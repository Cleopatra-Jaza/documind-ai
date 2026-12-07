import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { embed, generateText } from "ai";

if (fs.existsSync(".env.local")) {
  const buf = fs.readFileSync(".env.local");
  const text =
    buf[0] === 0xff && buf[1] === 0xfe
      ? buf.toString("utf16le")
      : buf.toString("utf8").replace(/^\uFEFF/, "");

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (key && val && !process.env[key]) process.env[key] = val;
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const geminiKey = process.env.GEMINI_API_KEY;

if (!supabaseUrl || !serviceKey || !geminiKey) {
  console.error("Missing required env vars in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey);
const google = createGoogleGenerativeAI({ apiKey: geminiKey });

async function runEval() {
  const { data: workspaces, error: wsErr } = await supabase
    .from("workspaces")
    .select("id, name")
    .limit(5);

  if (wsErr || !workspaces?.length) {
    console.error("No workspace found. Run 1-Click Demo once first.");
    process.exit(1);
  }

  let targetWorkspace = workspaces[0];
  let readyDocs: Array<{ file_name: string }> = [];

  for (const ws of workspaces) {
    const { data: docs } = await supabase
      .from("documents")
      .select("file_name")
      .eq("workspace_id", ws.id)
      .eq("status", "ready");

    if (docs && docs.length > 0) {
      targetWorkspace = ws;
      readyDocs = docs;
      break;
    }
  }

  if (!readyDocs.length) {
    console.error("No ready documents found in workspace.");
    process.exit(1);
  }

  console.log("\nEvaluating RAG Pipeline on Workspace:", targetWorkspace.name);
  console.log("Indexed Documents:", readyDocs.map((d) => d.file_name).join(", "), "\n");

  const testCases = [
    { question: "What is the remote work or hybrid work policy?", expectAnswerable: true },
    { question: "How many days of paid time off or annual leave are employees entitled to?", expectAnswerable: true },
    { question: "What is the invoice number, date, or total amount billed?", expectAnswerable: true },
    { question: "Who is the vendor or customer listed in the uploaded documents?", expectAnswerable: true },
    { question: "What is the company Mars colony relocation allowance?", expectAnswerable: false },
  ];

  const results: Array<{
    Question: string;
    Recall: number;
    Faithfulness: number;
    Relevance: number;
  }> = [];

  for (const tc of testCases) {
    const { embedding } = await embed({
      model: google.textEmbeddingModel("gemini-embedding-001"),
      value: tc.question,
      providerOptions: {
        google: { outputDimensionality: 768 },
      },
    });

    const { data: chunks, error: rpcErr } = await supabase.rpc(
      "hybrid_match_document_chunks",
      {
        p_workspace_id: targetWorkspace.id,
        p_query_text: tc.question,
        p_query_embedding: embedding,
        p_match_count: 5,
      }
    );

    if (rpcErr) {
      console.error("RPC Error:", rpcErr.message);
      continue;
    }

    const contextText = (chunks || [])
      .map(
        (c: { file_name: string; page_number: number; content: string }) =>
          `[Source: ${c.file_name}, Page ${c.page_number}]\n${c.content}`
      )
      .join("\n\n---\n\n");

    const { text: answer } = await generateText({
      model: google("gemini-3.5-flash-lite"),
      system:
        'Answer ONLY using the provided context with citations like (Source: file.pdf, Page X). If not in context, respond verbatim: "I couldn\'t find the answer to that in your uploaded documents."',
      prompt: `Context:\n${contextText}\n\nQuestion: ${tc.question}`,
    });

    const { text: judgeRaw } = await generateText({
      model: google("gemini-3.5-flash-lite"),
      prompt: `Score this RAG output from 0.0 to 1.0 as strict JSON only (no markdown): {"contextRecall": number, "faithfulness": number, "answerRelevance": number}
Question: ${tc.question}
Expected Answerable: ${tc.expectAnswerable}
Context:
${contextText}
Answer:
${answer}`,
    });

    const cleaned = judgeRaw.replace(/```json|```/g, "").trim();
    const score = JSON.parse(cleaned);

    results.push({
      Question: tc.question.slice(0, 42) + "...",
      Recall: Number(Number(score.contextRecall).toFixed(2)),
      Faithfulness: Number(Number(score.faithfulness).toFixed(2)),
      Relevance: Number(Number(score.answerRelevance).toFixed(2)),
    });
  }

  if (!results.length) {
    console.error("FAIL: No evaluation test cases succeeded.");
    process.exit(1);
  }

  console.table(results);

  const avgRecall = results.reduce((a, r) => a + r.Recall, 0) / results.length;
  const avgFaith = results.reduce((a, r) => a + r.Faithfulness, 0) / results.length;
  const avgRel = results.reduce((a, r) => a + r.Relevance, 0) / results.length;

  console.log(
    `\nAverages -> Recall: ${(avgRecall * 100).toFixed(1)}% | Faithfulness: ${(
      avgFaith * 100
    ).toFixed(1)}% | Relevance: ${(avgRel * 100).toFixed(1)}%\n`
  );

  if (avgFaith < 0.85) {
    console.error("FAIL: Faithfulness below 85%");
    process.exit(1);
  }

  console.log("PASS: RAG evaluation met quality threshold!");
}

runEval();
