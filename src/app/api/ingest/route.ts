import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { inngest } from "@/lib/inngest"
import { logger } from "@/lib/logger"
import { rateLimit } from "@/lib/ratelimit"
import { semanticCache } from "@/lib/semantic-cache"
import { getWorkspaceAccess } from "@/lib/audit"
import { logAuditEvent } from "@/lib/audit"

const ms = (start: number) => Math.round(performance.now() - start)

export async function POST(req: Request) {
  const totalStart = performance.now()
  const log = logger.child({ route: "/api/ingest" })
  let workspaceIdForLog: string | null = null
  let userIdForLog: string | undefined

  try {
    const admin = createServiceRoleClient()
    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) {
      log.warn({ durationMs: ms(totalStart), err: authError?.message }, "ingest unauthorized")
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }
    const userId = user.id
    userIdForLog = userId

    const rateLimitResult = await rateLimit(userId)
    if (!rateLimitResult.success) {
      const resetMs = rateLimitResult.reset ?? Date.now() + 60_000
      const retryAfter = Math.max(0, Math.ceil((resetMs - Date.now()) / 1000))
      log.warn(
        { durationMs: ms(totalStart), userId, retryAfter },
        "ingest rate limited",
      )
      return Response.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      )
    }

    const contentType = req.headers.get("content-type") ?? ""
    let workspaceId: string | null = null
    let file: File | null = null
    let url: string | null = null

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData()
      workspaceId = (formData.get("workspaceId") as string) || null
      file = (formData.get("file") as File) || null
    } else {
      const body = (await req.json()) as { workspaceId?: string; url?: string }
      workspaceId = body.workspaceId ?? null
      url = body.url ?? null
    }
    workspaceIdForLog = workspaceId

    if (!workspaceId) {
      log.warn({ userId, durationMs: ms(totalStart) }, "ingest missing workspaceId")
      return Response.json({ error: "workspaceId is required" }, { status: 400 })
    }

    const reqLog = log.child({ userId, workspaceId })

    const { data: workspace, error: wsError } = await admin
      .from("workspaces")
      .select("id")
      .eq("id", workspaceId)
      .single()

    if (wsError || !workspace) {
      reqLog.warn({ durationMs: ms(totalStart), err: wsError?.message }, "workspace not found")
      return Response.json({ error: "Workspace not found" }, { status: 404 })
    }

    const access = await getWorkspaceAccess(admin, workspaceId, user.id)
    if (!access.hasAccess) {
      reqLog.warn({ userId, workspaceId }, "workspace access denied")
      return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
    }
    // Only editor/admin can upload documents
    if (access.role === "viewer" && !access.isOwner) {
      reqLog.warn({ userId, workspaceId, role: access.role }, "viewer attempted upload")
      return Response.json(
        { error: "Viewers cannot upload documents" },
        { status: 403 },
      )
    }

    let documentId: string
    let fileName: string
    let fileType: string
    let fileBase64: string | null = null
    let fileSizeBytes: number | null = null

    const parseStart = performance.now()
    if (file) {
      const ext = file.name.toLowerCase().split(".").pop() ?? ""
      const supported = ["pdf", "docx", "txt", "md", "csv", "json"]
      if (!supported.includes(ext)) {
        reqLog.warn({ durationMs: ms(totalStart), ext }, "unsupported file type")
        return Response.json({ error: `Unsupported file type: .${ext}` }, { status: 400 })
      }

      fileName = file.name
      fileType = ext
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)
      fileSizeBytes = buffer.byteLength
      fileBase64 = buffer.toString("base64")

      const { data: docRow, error: docError } = await admin
        .from("documents")
        .insert({
          workspace_id: workspaceId,
          file_name: fileName,
          file_type: ext,
          page_count: 0,
          status: "processing",
        })
        .select("id")
        .single()

      if (docError || !docRow) {
        reqLog.error({ durationMs: ms(totalStart), err: docError?.message }, "failed to create document record")
        return Response.json({ error: `Failed to create document record: ${docError?.message ?? "unknown error"}` }, { status: 500 })
      }
      documentId = docRow.id
    } else if (url) {
      fileName = new URL(url).hostname.replace(/[^a-z0-9]/gi, "_") + ".html"
      fileType = "url"

      const { data: docRow, error: docError } = await admin
        .from("documents")
        .insert({
          workspace_id: workspaceId,
          file_name: fileName,
          file_type: "url",
          page_count: 0,
          status: "processing",
        })
        .select("id")
        .single()

      if (docError || !docRow) {
        reqLog.error({ durationMs: ms(totalStart), err: docError?.message }, "failed to create URL document record")
        return Response.json({ error: `Failed to create document record: ${docError?.message ?? "unknown error"}` }, { status: 500 })
      }
      documentId = docRow.id
    } else {
      reqLog.warn({ durationMs: ms(totalStart) }, "ingest missing file or url")
      return Response.json({ error: "file or url is required" }, { status: 400 })
    }
    const prepareMs = ms(parseStart)

    const enqueueStart = performance.now()
    await inngest.send({
      name: "document/process",
      data: {
        documentId,
        workspaceId,
        fileName,
        fileType,
        fileBase64,
        url,
      },
    })
    const enqueueMs = ms(enqueueStart)

    await semanticCache.invalidateWorkspace(workspaceId)

    reqLog.info({
      documentId,
      fileName,
      fileType,
      fileSizeBytes,
      prepareMs,
      enqueueMs,
      totalMs: ms(totalStart),
    }, "ingest queued")

    await logAuditEvent({
      workspaceId,
      userId: userIdForLog,
      action: "document.upload",
      targetType: "document",
      targetId: documentId,
      metadata: { fileName, fileType, fileSizeBytes },
    })

    return Response.json({
      success: true,
      documentId,
      file_name: fileName,
      status: "processing",
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    log.error({
      userId: userIdForLog,
      workspaceId: workspaceIdForLog,
      durationMs: ms(totalStart),
      err: err instanceof Error ? { message: err.message, stack: err.stack } : String(err),
    }, "ingest request failed")
    return Response.json(
      { error: message || "Ingest failed" },
      { status: 500 },
    )
  }
}
