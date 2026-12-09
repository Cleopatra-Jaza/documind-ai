@echo off
setlocal enabledelayedexpansion
cd /d "C:\Users\iDell_i7\Documents\DocuMind AI\documind-ai"
set "file=src/components/Sidebar.tsx"
set "marker=          )}"

setlocal enabledelayedexpansion
set "content="
set "found=0"
for /f "delims=" %%a in ('type "%file%"') do (
    set "line=%%a"
    if "!line!"=="%marker%" (
        echo !prefix!
        echo         </div>
        echo.
        echo         <div className="mt-5">
        echo            <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <div className="h-1 w-2 rounded-full bg-purple-600" />
              <span className="text-xs font-semibold uppercase tracking-wider text-purple-900 dark:text-purple-200/70">Chat History</span>
            </div>
            <button
              onClick={onNewChat}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-purple-900 dark:text-white hover:text-purple-600 hover:bg-purple-50/50 border border-purple-200/40 rounded-lg"
            >
              <Plus size={14} className="text-purple-900 dark:text-white" />
              New Chat
            </button>
          </div>
          <div className="max-h-[160px] overflow-y-auto pr-1 space-y-1">
            {chatSessions?.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-600 dark:text-slate-400">
                <LayoutDashboard size={32} className="mb-2 opacity-40" />
                <div className="text-sm">No chats yet</div>
              </div>
            ) : (
              chatSessions.map((session) => {
                const isActive = session.id === activeSessionId
                return (
                  <button
                    key={session.id}
                    onClick={() => onSessionSelect?.(session.id)}
                    className={cn(
                      "flex items-center gap-2 w-full px-3 py-2 text-sm rounded-lg border border-purple-200/20 text-slate-600 dark:text-purple-200/70 hover:bg-purple-50 dark:hover:bg-white/[0.05] hover:text-purple-600 dark:hover:text-white transition-colors",
                      isActive &&
                        "bg-purple-600/20 text-purple-900 font-semibold shadow-sm border-l-2 border-purple-600",
                    )}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">{session.title}</div>
                      <div className="text-[10px] text-slate-500 dark:text-purple-300/70">
                        {new Date(session.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        void fetch(`/api/sessions?sessionId=${encodeURIComponent(session.id)}`, {
                          method: "DELETE",
                        })
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 dark:text-purple-200/70 hover:text-red-400 transition-opacity p-1 rounded-md hover:bg-red-500/10"
                      aria-label={`Delete ${session.title}`}
                    >
                      <Trash2 size={12} className="text-slate-600 dark:text-purple-200/70" />
                    </button>
                  </button>
                )
              })
            )}</div>
        </div>

          <div className="mt-8">
) >> "%file%.tmp"
move /y "%file%.tmp" "%file%"
