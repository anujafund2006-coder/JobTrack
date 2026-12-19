
import { useEffect, useState } from "react";
import axios from "axios";
import {
  LayoutDashboard, BriefcaseBusiness, CalendarDays, FileText,
  Settings, Search, Bell, Plus, Clock, CheckCircle, Pencil,
  Trash2, X, Filter, RotateCcw, Download, User, Lock,
  LogOut, UploadCloud, FileCheck, ShieldCheck, Mail,
  MapPin, ArrowUpRight
} from "lucide-react";

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend
} from "recharts";

import "./App.css";

const API = "http://localhost:5000/api";
const API_URL = `${API}/applications`;

const COLORS = {
  Applied: "#6258e8",
  Interview: "#f59e0b",
  Selected: "#10b981",
  Rejected: "#ef4444"
};

const emptyForm = {
  company: "",
  role: "",
  location: "",
  type: "Internship",
  status: "Applied",
  date: ""
};

function AuthScreen({ onAuthSuccess }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const endpoint = mode === "signup"
        ? `${API}/auth/signup`
        : `${API}/auth/login`;

      const payload = mode === "signup"
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const response = await axios.post(endpoint, payload);
      onAuthSuccess(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to connect to JobTrack server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-icon"><BriefcaseBusiness /></div>
          <h1>JobTrack<span>.</span></h1>
          <p>Your career journey, organized.</p>
        </div>

        <div className="auth-tabs">
          <button className={mode === "login" ? "auth-tab active" : "auth-tab"}
            onClick={() => { setMode("login"); setError(""); }}>
            Login
          </button>
          <button className={mode === "signup" ? "auth-tab active" : "auth-tab"}
            onClick={() => { setMode("signup"); setError(""); }}>
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === "signup" && (
            <label>
              Full Name
              <input value={name} onChange={e => setName(e.target.value)}
                placeholder="Enter your name" required />
            </label>
          )}

          <label>
            Email Address
            <input type="email" value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com" required />
          </label>

          <label>
            Password
            <input type="password" value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              minLength={mode === "signup" ? 8 : undefined} required />
          </label>

          {error && <p className="auth-error">{error}</p>}

          <button className="primary-btn auth-submit" disabled={loading}>
            {loading ? "Please wait..." :
              mode === "login" ? "Login to JobTrack" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}

function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("jobtrack_token")
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("jobtrack_user") || "null");
    } catch {
      return null;
    }
  });

  const handleAuthSuccess = (data) => {
    if (!data?.token || !data?.user) {
      alert("Invalid authentication response.");
      return;
    }

    localStorage.setItem("jobtrack_token", data.token);
    localStorage.setItem("jobtrack_user", JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  };

  const handleLogout = () => {
    localStorage.removeItem("jobtrack_token");
    localStorage.removeItem("jobtrack_user");
    setToken(null);
    setUser(null);
  };

  if (!token) return <AuthScreen onAuthSuccess={handleAuthSuccess} />;

  return (
    <JobDashboard
      token={token}
      user={user}
      setUser={setUser}
      onLogout={handleLogout}
    />
  );
}

function JobDashboard({ token, user, setUser, onLogout }) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");

  const [resume, setResume] = useState(null);
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profileEmail, setProfileEmail] = useState(user?.email || "");

  const headers = { Authorization: `Bearer ${token}` };

  const fetchApplications = async () => {
    try {
      const response = await axios.get(API_URL, { headers });
      const rows = response.data?.data || [];

      setApplications(rows.map(app => ({
        ...app,
        date: app.date ? String(app.date).slice(0, 10) : ""
      })));
    } catch (error) {
      console.error(error);
      alert("Unable to load applications. Check backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const total = applications.length;
  const interviews = applications.filter(a => a.status === "Interview");
  const selected = applications.filter(a => a.status === "Selected");
  const rejected = applications.filter(a => a.status === "Rejected");
  const applied = applications.filter(a => a.status === "Applied");

  const filtered = applications.filter(app => {
    const search = searchTerm.toLowerCase();

    return (
      (app.company || "").toLowerCase().includes(search) ||
      (app.role || "").toLowerCase().includes(search) ||
      (app.location || "").toLowerCase().includes(search)
    ) &&
      (statusFilter === "All" || app.status === statusFilter) &&
      (typeFilter === "All" || app.type === typeFilter);
  });

  const monthlyData = (() => {
    const months = [];
    const today = new Date();

    for (let i = 5; i >= 0; i--) {
      const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
      months.push({
        month: date.toLocaleString("en-US", { month: "short" }),
        year: date.getFullYear(),
        count: 0
      });
    }

    applications.forEach(app => {
      if (!app.date) return;

      const date = new Date(`${app.date}T00:00:00`);
      const item = months.find(m =>
        m.month === date.toLocaleString("en-US", { month: "short" }) &&
        m.year === date.getFullYear()
      );

      if (item) item.count++;
    });

    return months;
  })();

  const statusData = [
    { name: "Applied", value: applied.length },
    { name: "Interview", value: interviews.length },
    { name: "Selected", value: selected.length },
    { name: "Rejected", value: rejected.length }
  ].filter(item => item.value > 0);

  const openAdd = () => {
    setEditId(null);
    setFormData(emptyForm);
    setShowModal(true);
  };

  const openEdit = (app) => {
    setEditId(app.id);
    setFormData({
      company: app.company,
      role: app.role,
      location: app.location,
      type: app.type,
      status: app.status,
      date: app.date
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editId !== null) {
        await axios.put(`${API_URL}/${editId}`, formData, { headers });
      } else {
        await axios.post(API_URL, formData, { headers });
      }

      await fetchApplications();
      setShowModal(false);
      setFormData(emptyForm);
      setEditId(null);
    } catch (error) {
      alert(error.response?.data?.message || "Unable to save application.");
    }
  };

  const deleteApplication = async (id) => {
    if (!window.confirm("Delete this application?")) return;

    try {
      await axios.delete(`${API_URL}/${id}`, { headers });
      await fetchApplications();
    } catch (error) {
      alert(error.response?.data?.message || "Unable to delete.");
    }
  };

  const navItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Applications", icon: BriefcaseBusiness },
    { name: "Interviews", icon: CalendarDays },
    { name: "Resume", icon: FileText },
    { name: "Settings", icon: Settings }
  ];

  const pageDescriptions = {
    Dashboard: "Your career journey at a glance.",
    Applications: "Manage and track all your job applications.",
    Interviews: "Keep track of your interview opportunities.",
    Resume: "Manage your professional resume.",
    Settings: "Manage your profile and account preferences."
  };

  const SectionCard = ({ children, className = "" }) => (
    <section className={`content-card ${className}`}>{children}</section>
  );

  const ApplicationsTable = ({ data }) => (
    <>
      <div className="filter-panel">
        <div className="search-box">
          <Search size={18} />
          <input placeholder="Search company, role or location..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)} />
        </div>

        <div className="filter-control">
          <Filter size={17} />
          <select value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}>
            <option>All</option>
            <option>Applied</option>
            <option>Interview</option>
            <option>Selected</option>
            <option>Rejected</option>
          </select>
        </div>

        <div className="filter-control">
          <BriefcaseBusiness size={17} />
          <select value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}>
            <option>All</option>
            <option>Internship</option>
            <option>Full-time</option>
            <option>Part-time</option>
          </select>
        </div>

        <button className="secondary-btn" onClick={() => {
          setSearchTerm("");
          setStatusFilter("All");
          setTypeFilter("All");
        }}>
          <RotateCcw size={15} /> Clear
        </button>
      </div>

      <p className="results-info">
        Showing {data.length} of {applications.length} applications
      </p>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Job Role</th>
              <th>Location</th>
              <th>Job Type</th>
              <th>Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="empty-state">Loading...</td></tr>
            ) : data.length ? data.map(app => (
              <tr key={app.id}>
                <td><strong>{app.company}</strong></td>
                <td>{app.role}</td>
                <td>{app.location}</td>
                <td>{app.type}</td>
                <td>{app.date}</td>
                <td>
                  <span className={`status ${(app.status || "").toLowerCase()}`}>
                    {app.status}
                  </span>
                </td>
                <td>
                  <button className="action-btn edit-btn"
                    title="Edit" onClick={() => openEdit(app)}>
                    <Pencil size={15} />
                  </button>
                  <button className="action-btn delete-btn"
                    title="Delete" onClick={() => deleteApplication(app.id)}>
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            )) : (
              <tr><td colSpan="7" className="empty-state">
                No applications found.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><BriefcaseBusiness size={21} /></div>
          <span>JobTrack<span className="brand-dot">.</span></span>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav className="sidebar-nav">
          {navItems.map(item => {
            const Icon = item.icon;

            return (
              <button key={item.name}
                className={`nav-item ${activePage === item.name ? "active" : ""}`}
                onClick={() => setActivePage(item.name)}>
                <Icon size={19} />
                <span>{item.name}</span>
                {activePage === item.name && <span className="nav-indicator" />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon"><ShieldCheck size={20} /></div>
            <div>
              <strong>Stay organized</strong>
              <small>Your next opportunity awaits.</small>
            </div>
          </div>

          <div className="profile">
            <div className="avatar">
              {(user?.name || "A").charAt(0).toUpperCase()}
            </div>
            <div className="profile-details">
              <strong>{user?.name || "My Profile"}</strong>
              <small>{user?.email || "Job Seeker"}</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="breadcrumb">Workspace <span>/</span> {activePage}</div>
            <h1>{activePage}</h1>
            <p>{pageDescriptions[activePage]}</p>
          </div>

          <div className="top-actions">
            <button className="icon-btn" title="Notifications">
              <Bell size={19} />
            </button>
            {activePage !== "Settings" &&
              activePage !== "Resume" &&
              activePage !== "Interviews" && (
                <button className="primary-btn" onClick={openAdd}>
                  <Plus size={17} /> Add Application
                </button>
              )}
            <button className="secondary-btn logout-btn" onClick={onLogout}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        </header>

        {/* DASHBOARD */}
        {activePage === "Dashboard" && (
          <>
            <section className="stats-grid">
              {[
                { label: "Total Applications", value: total, icon: BriefcaseBusiness, color: "purple" },
                { label: "Interviews", value: interviews.length, icon: Clock, color: "blue" },
                { label: "Selected", value: selected.length, icon: CheckCircle, color: "green" },
                { label: "Rejected", value: rejected.length, icon: X, color: "orange" }
              ].map(item => {
                const Icon = item.icon;
                return (
                  <div className="stat-card" key={item.label}>
                    <div className={`stat-icon ${item.color}`}><Icon /></div>
                    <p>{item.label}</p>
                    <h2>{item.value}</h2>
                    <small><ArrowUpRight size={13} /> Updated application statistics</small>
                  </div>
                );
              })}
            </section>

            <section className="analytics-section">
              <div className="section-title">
                <div>
                  <h2>Application Analytics</h2>
                  <p>Understand your job application performance.</p>
                </div>
              </div>

              <div className="analytics-grid">
                <div className="chart-card">
                  <div className="chart-heading">
                    <div>
                      <h3>Monthly Applications</h3>
                      <p>Activity over the last 6 months</p>
                    </div>
                    <div className="chart-icon purple"><CalendarDays /></div>
                  </div>
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0f5" />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                        <Tooltip />
                        <Bar dataKey="count" name="Applications"
                          fill="#6258e8" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="chart-card">
                  <div className="chart-heading">
                    <div>
                      <h3>Application Status</h3>
                      <p>Distribution of applications</p>
                    </div>
                    <div className="chart-icon green"><CheckCircle /></div>
                  </div>
                  {statusData.length ? (
                    <div className="chart-area">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={statusData} dataKey="value"
                            nameKey="name" innerRadius={55} outerRadius={85}
                            paddingAngle={4}>
                            {statusData.map(item => (
                              <Cell key={item.name} fill={COLORS[item.name]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="chart-empty">No application data available yet.</div>
                  )}
                </div>
              </div>
            </section>

            <SectionCard>
              <div className="section-header">
                <div>
                  <h2>Recent Applications</h2>
                  <p>Your latest job applications</p>
                </div>
                <button className="text-btn" onClick={() => setActivePage("Applications")}>
                  View All <ArrowUpRight size={15} />
                </button>
              </div>
              <ApplicationsTable data={filtered.slice(0, 5)} />
            </SectionCard>
          </>
        )}

        {/* APPLICATIONS */}
        {activePage === "Applications" && (
          <SectionCard>
            <div className="section-header">
              <div>
                <h2>All Job Applications</h2>
                <p>Add, edit, search and track your applications.</p>
              </div>
              <button className="primary-btn" onClick={openAdd}>
                <Plus size={17} /> Add New
              </button>
            </div>
            <ApplicationsTable data={filtered} />
          </SectionCard>
        )}

        {/* INTERVIEWS */}
        {activePage === "Interviews" && (
          <SectionCard>
            <div className="section-header">
              <div>
                <h2>Interview Schedule</h2>
                <p>Applications currently in the interview stage.</p>
              </div>
              <span className="count-pill">{interviews.length} Interviews</span>
            </div>

            {interviews.length ? (
              <div className="interview-grid">
                {interviews.map(app => (
                  <div className="interview-card" key={app.id}>
                    <div className="interview-card-top">
                      <div className="company-avatar">
                        {(app.company || "C").charAt(0).toUpperCase()}
                      </div>
                      <span className="status interview">Interview</span>
                    </div>
                    <h3>{app.company}</h3>
                    <p className="interview-role">{app.role}</p>
                    <div className="interview-meta">
                      <span><MapPin size={15} /> {app.location || "Location not specified"}</span>
                      <span><CalendarDays size={15} /> {app.date || "Date not specified"}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-panel">
                <div className="empty-icon"><CalendarDays /></div>
                <h3>No interviews yet</h3>
                <p>When an application moves to Interview status, it will appear here.</p>
                <button className="secondary-btn" onClick={() => setActivePage("Applications")}>
                  View Applications
                </button>
              </div>
            )}
          </SectionCard>
        )}

        {/* RESUME */}
        {activePage === "Resume" && (
          <div className="resume-layout">
            <SectionCard className="resume-main-card">
              <div className="section-header">
                <div>
                  <h2>Resume Manager</h2>
                  <p>Upload and manage your professional resume.</p>
                </div>
                <span className="count-pill">PDF Document</span>
              </div>

              <div className="resume-upload">
                <div className="upload-icon"><UploadCloud size={34} /></div>
                <h3>Upload your resume</h3>
                <p>Choose a PDF resume from your computer.</p>
                <label className="upload-btn">
                  <UploadCloud size={17} /> Choose PDF
                  <input type="file" accept=".pdf,application/pdf"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;

                      if (file.type !== "application/pdf") {
                        alert("Please select a PDF file.");
                        e.target.value = "";
                        return;
                      }

                      setResume(file);
                    }} />
                </label>
                <small>PDF format only</small>
              </div>

              {resume ? (
                <div className="resume-file-card">
                  <div className="pdf-icon"><FileText size={25} /></div>
                  <div className="resume-file-details">
                    <strong>{resume.name}</strong>
                    <small>{(resume.size / 1024).toFixed(1)} KB · PDF file selected</small>
                  </div>
                  <button className="action-btn delete-btn"
                    title="Remove selected file" onClick={() => setResume(null)}>
                    <X size={17} />
                  </button>
                </div>
              ) : (
                <div className="resume-empty-file">
                  <FileText size={20} />
                  <span>No resume selected yet</span>
                </div>
              )}

              <button className="primary-btn resume-download"
                disabled={!resume}
                onClick={() => {
                  if (!resume) return;
                  const url = URL.createObjectURL(resume);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = resume.name;
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}>
                <Download size={17} /> Download Selected Resume
              </button>

              <p className="resume-note">
                <ShieldCheck size={15} />
                Your selected file stays on this device in this version.
                Permanent cloud storage requires a backend upload feature.
              </p>
            </SectionCard>

            <aside className="resume-side">
              <div className="resume-tips-card">
                <div className="tips-heading">
                  <div className="tips-icon"><FileCheck /></div>
                  <div>
                    <h3>Resume Checklist</h3>
                    <p>Before applying for a job</p>
                  </div>
                </div>
                {[
                  "Keep your contact information updated.",
                  "Highlight relevant projects and experience.",
                  "Use clear headings and readable formatting.",
                  "Check spelling and grammar.",
                  "Keep your resume concise and relevant."
                ].map((tip, index) => (
                  <div className="resume-tip" key={index}>
                    <CheckCircle size={17} />
                    <p>{tip}</p>
                  </div>
                ))}
              </div>

              <div className="resume-help-card">
                <div className="help-icon"><ShieldCheck /></div>
                <h3>Keep it professional</h3>
                <p>Use a clear, updated PDF resume when applying for opportunities.</p>
              </div>
            </aside>
          </div>
        )}

        {/* SETTINGS */}
        {activePage === "Settings" && (
          <div className="settings-layout">
            <SectionCard className="settings-main-card">
              <div className="section-header">
                <div>
                  <h2>Personal Information</h2>
                  <p>Update your profile details.</p>
                </div>
                <div className="settings-heading-icon"><User /></div>
              </div>

              <div className="settings-profile-banner">
                <div className="settings-avatar">
                  {(profileName || "A").charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3>{profileName || "Your Name"}</h3>
                  <p>{profileEmail || "Your email address"}</p>
                </div>
              </div>

              <form className="settings-form" onSubmit={e => {
                e.preventDefault();
                const updatedUser = {
                  ...user,
                  name: profileName.trim(),
                  email: profileEmail.trim()
                };
                setUser(updatedUser);
                localStorage.setItem("jobtrack_user", JSON.stringify(updatedUser));
                alert("Profile updated locally.");
              }}>
                <label>
                  Full Name
                  <div className="settings-input">
                    <User size={17} />
                    <input value={profileName}
                      onChange={e => setProfileName(e.target.value)}
                      placeholder="Enter your full name" required />
                  </div>
                </label>

                <label>
                  Email Address
                  <div className="settings-input">
                    <Mail size={17} />
                    <input type="email" value={profileEmail}
                      onChange={e => setProfileEmail(e.target.value)}
                      placeholder="Enter your email address" required />
                  </div>
                </label>

                <button type="submit" className="primary-btn save-settings-btn">
                  Save Changes
                </button>
              </form>
            </SectionCard>

            <aside className="settings-side">
              <div className="settings-account-card">
                <div className="settings-heading-icon"><Lock /></div>
                <h3>Account & Security</h3>
                <p>Your account is protected by your login credentials.</p>
                <div className="account-info-row">
                  <ShieldCheck size={18} />
                  <span>Authenticated account</span>
                </div>
                <div className="account-info-row">
                  <Mail size={18} />
                  <span>{profileEmail || "Email not available"}</span>
                </div>
                <button className="secondary-btn settings-logout" onClick={onLogout}>
                  <LogOut size={16} /> Logout from JobTrack
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* ADD / EDIT MODAL */}
        {showModal && (
          <div className="modal-overlay">
            <div className="modal">
              <div className="modal-header">
                <div>
                  <h2>{editId !== null ? "Edit Application" : "Add Application"}</h2>
                  <p>Enter your job application details.</p>
                </div>
                <button className="close-btn" onClick={() => setShowModal(false)}>
                  <X size={19} />
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                {[
                  ["company", "Company Name"],
                  ["role", "Job Role"],
                  ["location", "Location"]
                ].map(([name, label]) => (
                  <div key={name}>
                    <label>{label}</label>
                    <input name={name} value={formData[name]}
                      onChange={e => setFormData({
                        ...formData, [name]: e.target.value
                      })}
                      placeholder={`Enter ${label.toLowerCase()}`} required />
                  </div>
                ))}

                <label>Job Type</label>
                <select name="type" value={formData.type}
                  onChange={e => setFormData({
                    ...formData, type: e.target.value
                  })}>
                  <option>Internship</option>
                  <option>Full-time</option>
                  <option>Part-time</option>
                </select>

                <label>Status</label>
                <select name="status" value={formData.status}
                  onChange={e => setFormData({
                    ...formData, status: e.target.value
                  })}>
                  <option>Applied</option>
                  <option>Interview</option>
                  <option>Selected</option>
                  <option>Rejected</option>
                </select>

                <label>Applied Date</label>
                <input type="date" name="date" value={formData.date}
                  onChange={e => setFormData({
                    ...formData, date: e.target.value
                  })} required />

                <button type="submit" className="primary-btn modal-submit">
                  {editId !== null ? "Update Application" : "Save Application"}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
