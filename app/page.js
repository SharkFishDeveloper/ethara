"use client";

import { useEffect, useState } from "react";

const emptyTask = { title: "", description: "", projectId: "", assigneeId: "", dueDate: "" };
const emptyProject = { name: "", description: "" };

const STATUS_META = {
  TODO:        { label: "To Do",       dot: "bg-slate-400",  chip: "bg-slate-50 text-slate-600 border-slate-200" },
  IN_PROGRESS: { label: "In Progress", dot: "bg-blue-500",   chip: "bg-blue-50 text-blue-700 border-blue-200"   },
  DONE:        { label: "Done",        dot: "bg-emerald-500",chip: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

const PROJ_COLORS = ["bg-slate-900","bg-blue-900","bg-indigo-900","bg-violet-900","bg-rose-900","bg-teal-900"];

export default function Home() {
  const [mode, setMode]           = useState("login");
  const [token, setToken]         = useState("");
  const [user, setUser]           = useState(null);
  const [authForm, setAuthForm]   = useState({ name:"", email:"", password:"", role:"MEMBER" });
  const [projectForm, setProjectForm] = useState(emptyProject);
  const [taskForm, setTaskForm]   = useState(emptyTask);
  const [dashboard, setDashboard] = useState({ overdue:0, tasks:[] });
  const [projects, setProjects]   = useState([]);
  const [users, setUsers]         = useState([]);
  const [toast, setToast]         = useState(null);
  const [loading, setLoading]     = useState(false);
  const [view, setView]           = useState("overview");

  useEffect(() => {
    const t = window.localStorage.getItem("tm-token");
    const u = window.localStorage.getItem("tm-user");
    if (t) setToken(t);
    if (u) setUser(JSON.parse(u));
  }, []);

  useEffect(() => { if (token) loadAll(token); }, [token]);

  function notify(msg, type = "ok") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function api(path, opts = {}) {
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res  = await fetch(path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  async function loadAll(activeToken = token) {
    try {
      const h = activeToken ? { Authorization: `Bearer ${activeToken}` } : undefined;
      const [db, pr, us] = await Promise.all([
        fetch("/api/dashboard", { headers: h }).then(r => r.json()),
        fetch("/api/projects",  { headers: h }).then(r => r.json()),
        fetch("/api/users",     { headers: h }).then(r => r.json()),
      ]);
      if (db.error) throw new Error(db.error);
      setDashboard(db);
      setProjects(pr.projects || []);
      setUsers(us.users || []);
    } catch (e) { notify(e.message, "err"); logout(); }
  }

  async function handleAuth(e) {
    e.preventDefault(); setLoading(true);
    try {
      const ep      = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload = mode === "login" ? { email: authForm.email, password: authForm.password } : authForm;
      const data    = await fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then(r => r.json());
      if (data.error) throw new Error(data.error);
      window.localStorage.setItem("tm-token", data.token);
      window.localStorage.setItem("tm-user",  JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setAuthForm({ name:"", email:"", password:"", role:"MEMBER" });
    } catch (e) { notify(e.message, "err"); }
    finally { setLoading(false); }
  }

  async function handleProject(e) {
    e.preventDefault(); setLoading(true);
    try {
      await api("/api/projects", { method:"POST", body:JSON.stringify(projectForm) });
      setProjectForm(emptyProject); notify("Project created."); await loadAll();
    } catch (e) { notify(e.message, "err"); }
    finally { setLoading(false); }
  }

  async function handleTask(e) {
    e.preventDefault(); setLoading(true);
    try {
      await api("/api/tasks", { method:"POST", body:JSON.stringify(taskForm) });
      setTaskForm(emptyTask); notify("Task created."); await loadAll();
    } catch (e) { notify(e.message, "err"); }
    finally { setLoading(false); }
  }

  async function updateStatus(taskId, status) {
    try {
      await api(`/api/tasks/${taskId}`, { method:"PUT", body:JSON.stringify({ status }) });
      await loadAll();
    } catch (e) { notify(e.message, "err"); }
  }

  function logout() {
    ["tm-token","tm-user"].forEach(k => window.localStorage.removeItem(k));
    setToken(""); setUser(null); setProjects([]); setUsers([]);
    setDashboard({ overdue:0, tasks:[] });
  }

  const pending = dashboard.tasks?.filter(t => t.status !== "DONE") || [];
  const done    = dashboard.tasks?.filter(t => t.status === "DONE")  || [];
  const pct     = dashboard.tasks?.length ? Math.round((done.length / dashboard.tasks.length) * 100) : 0;

  /* shared input classes */
  const inp = "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition";
  const sel = `${inp} appearance-none cursor-pointer`;
  const btn = "w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed";

  /* ── AUTH ── */
  if (!user) return (
    <div className="min-h-screen flex">
      {/* left panel */}
      <div className="hidden lg:flex lg:w-[44%] bg-slate-900 flex-col justify-between p-12 relative overflow-hidden">
        <div className="text-white text-lg font-semibold tracking-tight">Taskflow</div>
        <div>
          <h1 className="text-white text-5xl font-bold leading-tight tracking-tight mb-4">
            Manage work.<br />Ship faster.
          </h1>
          <p className="text-slate-400 text-base font-light leading-relaxed max-w-xs">
            A clean workspace for teams that care about clarity and execution.
          </p>
        </div>
        {/* decorative grid */}
        <div className="absolute inset-0 pointer-events-none">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="absolute left-0 right-0 border-t border-white/5" style={{ top: `${10 + i * 12}%` }} />
          ))}
        </div>
      </div>

      {/* right panel */}
      <div className="flex-1 flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-slate-900 mb-1 tracking-tight">
            {mode === "login" ? "Welcome back" : "Create account"}
          </h2>
          <p className="text-sm text-slate-400 mb-8">
            {mode === "login" ? "Sign in to your workspace." : "Get started for free."}
          </p>

          {/* tab toggle */}
          <div className="flex bg-slate-100 rounded-lg p-1 mb-7">
            {["login","signup"].map(m => (
              <button key={m} type="button"
                onClick={() => setMode(m)}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition ${mode===m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>
                {m === "login" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Full name</label>
                <input className={inp} placeholder="Alex Johnson" value={authForm.name} onChange={e => setAuthForm(c => ({...c, name: e.target.value}))} />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Email</label>
              <input type="email" className={inp} placeholder="you@company.com" value={authForm.email} onChange={e => setAuthForm(c => ({...c, email: e.target.value}))} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
              <input type="password" className={inp} placeholder="Min 8 characters" value={authForm.password} onChange={e => setAuthForm(c => ({...c, password: e.target.value}))} />
            </div>
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Role</label>
                <select className={sel} value={authForm.role} onChange={e => setAuthForm(c => ({...c, role: e.target.value}))}>
                  <option value="MEMBER">Member</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
            )}
            <button type="submit" className={`${btn} mt-2`} disabled={loading}>
              {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>
        </div>
      </div>

      {toast && <Toast toast={toast} />}
    </div>
  );

  /* ── NAV ITEMS ── */
  const navItems = [
    { id:"overview",  label:"Overview"  },
    { id:"tasks",     label:"Tasks"     },
    ...(user.role === "ADMIN"
      ? [{ id:"projects", label:"Projects" }, { id:"new-task", label:"New Task" }]
      : []),
  ];

  /* ── APP ── */
  return (
    <div className="flex min-h-screen bg-slate-50">

      {/* SIDEBAR */}
      <aside className="w-56 shrink-0 bg-slate-900 flex flex-col sticky top-0 h-screen">
        <div className="px-6 py-7 border-b border-white/10">
          <span className="text-white text-lg font-bold tracking-tight">Taskflow</span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {navItems.map(n => (
            <button key={n.id} onClick={() => setView(n.id)}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition text-left
                ${view === n.id ? "bg-white/15 text-white" : "text-slate-400 hover:text-white hover:bg-white/8"}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${view === n.id ? "bg-white" : "bg-white/20"}`} />
              {n.label}
            </button>
          ))}
        </nav>

        <div className="px-3 pb-6 border-t border-white/10 pt-4 space-y-3">
          <div className="flex items-center gap-3 px-3.5">
            <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-white text-sm font-semibold shrink-0">
              {user.name?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-white text-sm font-semibold truncate">{user.name}</div>
              <div className="text-slate-500 text-xs uppercase tracking-wide">{user.role}</div>
            </div>
          </div>
          <button onClick={logout}
            className="w-full px-3.5 py-2 rounded-lg border border-white/10 text-slate-400 text-sm hover:text-white hover:border-white/25 transition">
            Sign out
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-5xl px-10 py-10">

          {/* ── OVERVIEW ── */}
          {view === "overview" && (
            <>
              <div className="flex items-start justify-between mb-8">
                <div>
                  <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Overview</h1>
                  <p className="text-slate-400 text-sm mt-1">
                    {new Date().toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric" })}
                  </p>
                </div>
                <button onClick={() => loadAll()}
                  className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 transition">
                  Refresh
                </button>
              </div>

              {/* STATS */}
              <div className="grid grid-cols-4 gap-px bg-slate-200 rounded-xl overflow-hidden mb-8 border border-slate-200">
                {[
                  { label:"Total Tasks",  value: dashboard.tasks?.length || 0 },
                  { label:"Completed",    value: done.length    },
                  { label:"Pending",      value: pending.length },
                  { label:"Completion",   value: `${pct}%`, sub: true },
                ].map(s => (
                  <div key={s.label} className="bg-white px-6 py-5">
                    <div className="text-3xl font-bold text-slate-900 tracking-tight">{s.value}</div>
                    <div className="text-xs text-slate-400 uppercase tracking-wider mt-1.5">{s.label}</div>
                    {s.sub && (
                      <div className="h-1 bg-slate-100 rounded mt-3 overflow-hidden">
                        <div className="h-full bg-slate-900 rounded transition-all duration-500" style={{ width:`${pct}%` }} />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {dashboard.overdue > 0 && (
                <div className="mb-6 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm font-medium">
                  {dashboard.overdue} task{dashboard.overdue > 1 ? "s are" : " is"} overdue
                </div>
              )}

              <div className="grid grid-cols-2 gap-5">

                {/* LEFT PANEL — Admin: Projects | Member: Pending Tasks */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">
                      {user.role === "ADMIN" ? "Projects" : "Pending Tasks"}
                    </h2>
                    <span className="text-xs font-semibold bg-slate-100 text-slate-500 rounded-full px-2 py-0.5">
                      {user.role === "ADMIN" ? projects.length : pending.length}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-50 max-h-96 overflow-y-auto">
                    {user.role === "ADMIN" ? (
                      projects.length === 0
                        ? <EmptyRow text="No projects yet." />
                        : projects.map((p, i) => {
                            const tc = dashboard.tasks?.filter(t => String(t.projectId) === String(p.id)).length || 0;
                            return (
                              <div key={p.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition">
                                <div className={`w-1 h-9 rounded-full shrink-0 ${PROJ_COLORS[i % PROJ_COLORS.length]}`} />
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-semibold text-slate-800 truncate">{p.name}</div>
                                  {p.description && <div className="text-xs text-slate-400 truncate mt-0.5">{p.description}</div>}
                                </div>
                                <span className="text-xs text-slate-400 shrink-0">{tc} task{tc !== 1 ? "s" : ""}</span>
                              </div>
                            );
                          })
                    ) : (
                      pending.length === 0
                        ? <EmptyRow text="You are all caught up." />
                        : pending.map(t => {
                            const m = STATUS_META[t.status] || STATUS_META.TODO;
                            return (
                              <div key={t.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition">
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-semibold text-slate-800 truncate">{t.title}</div>
                                  <div className="text-xs text-slate-400 mt-0.5">{t.projectName || "No project"} · Due {t.dueDate ? t.dueDate.slice(0,10) : "—"}</div>
                                </div>
                                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold border rounded-full px-2.5 py-1 shrink-0 ${m.chip}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                                  {m.label}
                                </span>
                              </div>
                            );
                          })
                    )}
                  </div>
                </div>

                {/* RIGHT PANEL — Admin: Team | Member: Completed */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">
                      {user.role === "ADMIN" ? "Team" : "Completed"}
                    </h2>
                    <span className="text-xs font-semibold bg-slate-100 text-slate-500 rounded-full px-2 py-0.5">
                      {user.role === "ADMIN" ? users.length : done.length}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-50 max-h-96 overflow-y-auto">
                    {user.role === "ADMIN" ? (
                      users.length === 0
                        ? <EmptyRow text="No team members found." />
                        : users.map(u => (
                            <div key={u.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 ${u.role === "ADMIN" ? "bg-slate-900" : "bg-slate-500"}`}>
                                {u.name?.[0]?.toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-semibold text-slate-800">{u.name}</div>
                                <div className="text-xs text-slate-400 truncate">{u.email}</div>
                              </div>
                              <span className={`text-xs font-bold rounded px-2 py-0.5 ${u.role === "ADMIN" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"}`}>
                                {u.role}
                              </span>
                            </div>
                          ))
                    ) : (
                      done.length === 0
                        ? <EmptyRow text="No completed tasks yet." />
                        : done.map(t => (
                            <div key={t.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition opacity-60">
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-semibold text-slate-800 line-through truncate">{t.title}</div>
                                <div className="text-xs text-slate-400 mt-0.5">{t.projectName || "No project"}</div>
                              </div>
                              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold border rounded-full px-2.5 py-1 ${STATUS_META.DONE.chip}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META.DONE.dot}`} />
                                Done
                              </span>
                            </div>
                          ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── ALL TASKS ── */}
          {view === "tasks" && (
            <>
              <div className="flex items-start justify-between mb-8">
                <div>
                  <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Tasks</h1>
                  <p className="text-slate-400 text-sm mt-1">{user.role === "ADMIN" ? "All tasks across projects" : "Tasks assigned to you"}</p>
                </div>
                <button onClick={() => loadAll()} className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 transition">Refresh</button>
              </div>

              {dashboard.tasks?.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl flex flex-col items-center justify-center py-24 text-center">
                  <p className="text-xl font-bold text-slate-900">No tasks yet</p>
                  <p className="text-slate-400 text-sm mt-1">{user.role === "ADMIN" ? "Create a task from the sidebar." : "Ask your admin to assign a task."}</p>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-[2fr_1fr_1fr_0.8fr_1fr] gap-3 px-5 py-3 bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider">
                    <span>Task</span><span>Project</span><span>Assignee</span><span>Due</span><span>Status</span>
                  </div>
                  {dashboard.tasks.map(t => {
                    const m = STATUS_META[t.status] || STATUS_META.TODO;
                    const canEdit = user.role === "ADMIN" || Number(t.assigneeId) === user.id;
                    return (
                      <div key={t.id} className="grid grid-cols-[2fr_1fr_1fr_0.8fr_1fr] gap-3 px-5 py-4 border-b border-slate-50 hover:bg-slate-50/60 transition items-center last:border-b-0">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{t.title}</div>
                          {t.description && <div className="text-xs text-slate-400 mt-0.5 truncate">{t.description}</div>}
                        </div>
                        <span className="text-sm text-slate-500">{t.projectName || "—"}</span>
                        <span className="text-sm text-slate-500">{t.assigneeName || "—"}</span>
                        <span className="text-xs text-slate-400 tabular-nums">{t.dueDate ? t.dueDate.slice(0,10) : "—"}</span>
                        <span>
                          {canEdit ? (
                            <select
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-slate-900 cursor-pointer appearance-none pr-6 transition"
                              value={t.status}
                              onChange={e => updateStatus(t.id, e.target.value)}>
                              <option value="TODO">To Do</option>
                              <option value="IN_PROGRESS">In Progress</option>
                              <option value="DONE">Done</option>
                            </select>
                          ) : (
                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold border rounded-full px-2.5 py-1 ${m.chip}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                              {m.label}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ── PROJECTS (admin only) ── */}
          {view === "projects" && user.role === "ADMIN" && (
            <>
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Projects</h1>
                <p className="text-slate-400 text-sm mt-1">Create and manage your projects</p>
              </div>
              <div className="grid grid-cols-[380px_1fr] gap-6 items-start">
                {/* form */}
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-base font-semibold text-slate-900 mb-5">New project</h2>
                  <form onSubmit={handleProject} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Project name</label>
                      <input className={inp} placeholder="Q3 Roadmap" value={projectForm.name} onChange={e => setProjectForm(c => ({...c, name: e.target.value}))} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Description</label>
                      <textarea className={`${inp} min-h-[88px] resize-y`} placeholder="What is this project about?" value={projectForm.description} onChange={e => setProjectForm(c => ({...c, description: e.target.value}))} />
                    </div>
                    <button type="submit" className={btn} disabled={loading}>{loading ? "Saving…" : "Create project"}</button>
                  </form>
                </div>
                {/* list */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">All projects</h2>
                    <span className="text-xs font-semibold bg-slate-100 text-slate-500 rounded-full px-2 py-0.5">{projects.length}</span>
                  </div>
                  <div className="divide-y divide-slate-50">
                    {projects.length === 0 ? <EmptyRow text="No projects yet." /> : projects.map((p, i) => {
                      const tc = dashboard.tasks?.filter(t => String(t.projectId) === String(p.id)).length || 0;
                      return (
                        <div key={p.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition">
                          <div className={`w-1 h-9 rounded-full shrink-0 ${PROJ_COLORS[i % PROJ_COLORS.length]}`} />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-slate-800">{p.name}</div>
                            {p.description && <div className="text-xs text-slate-400 truncate mt-0.5">{p.description}</div>}
                          </div>
                          <span className="text-xs text-slate-400">{tc} task{tc !== 1 ? "s" : ""}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── NEW TASK (admin only) ── */}
          {view === "new-task" && user.role === "ADMIN" && (
            <>
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">New Task</h1>
                <p className="text-slate-400 text-sm mt-1">Assign work to a team member</p>
              </div>
              <div className="max-w-xl">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <form onSubmit={handleTask} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Task title</label>
                      <input className={inp} placeholder="Draft release checklist" value={taskForm.title} onChange={e => setTaskForm(c => ({...c, title: e.target.value}))} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Description</label>
                      <textarea className={`${inp} min-h-[80px] resize-y`} placeholder="Additional details…" value={taskForm.description} onChange={e => setTaskForm(c => ({...c, description: e.target.value}))} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Project</label>
                        <select className={sel} value={taskForm.projectId} onChange={e => setTaskForm(c => ({...c, projectId: e.target.value}))}>
                          <option value="">Select project</option>
                          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Assignee</label>
                        <select className={sel} value={taskForm.assigneeId} onChange={e => setTaskForm(c => ({...c, assigneeId: e.target.value}))}>
                          <option value="">Select member</option>
                          {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Due date</label>
                      <input type="date" className={`${inp} max-w-[200px]`} value={taskForm.dueDate} onChange={e => setTaskForm(c => ({...c, dueDate: e.target.value}))} />
                    </div>
                    <button type="submit" className={btn} disabled={loading}>{loading ? "Saving…" : "Create task"}</button>
                  </form>
                </div>
              </div>
            </>
          )}

        </div>
      </main>

      {toast && <Toast toast={toast} />}
    </div>
  );
}

function EmptyRow({ text }) {
  return (
    <div className="px-5 py-10 text-center text-sm text-slate-400">{text}</div>
  );
}

function Toast({ toast }) {
  return (
    <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg text-sm font-medium text-white shadow-lg animate-fade-up
      ${toast.type === "err" ? "bg-red-600" : "bg-slate-900"}`}>
      {toast.msg}
    </div>
  );
}