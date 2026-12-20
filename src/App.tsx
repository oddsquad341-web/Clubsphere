// @ts-nocheck
import { useState, useEffect, useCallback, createContext, useContext, useRef } from "react";
import { fetchEvents, createEventDb, deleteEventDb, getMyRegistration, registerForEvent, fetchClubs, setFollow, fetchMyApplications, fetchUniversities, createUniversityDb, setUniversityActive, setMyUniversity, fetchMyClub, fetchAnnouncements, createAnnouncementDb, deleteAnnouncementDb, fetchRoles, createRoleDb, deleteRoleDb, fetchUsers, updateUserRole, setUserStatus, currentUserId, logAudit, fetchAdminClubs, createClubDb, assignClubAdmin, assignClubFaculty, fetchPendingEvents, setEventStatus, fetchApprovalAudit, fetchClubRegistrations, setAttendedDb, cancelRegistrationDb, fetchFollowers, removeFollowerDb, fetchSettings, saveSettings, DEFAULT_SETTINGS, fetchMyClubProfile, fetchClubProfileById, saveClubProfile, payForEvent, checkInRegistration, fetchMyProfile, saveMyProfile, uploadPoster, fetchNotifications, markNotifRead, markAllNotifsRead, subscribeNotifications, fetchTeam, addTeamMemberDb, removeTeamMemberDb, fetchAnalytics } from "./lib/data";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { pushSupported, pushEnabled, enablePush, disablePush } from "./lib/push";
import { supabaseEnabled, sendOtp, verifyOtp, getProfile, getCurrentSession, signOut, friendlyAuthError } from "./lib/supabase";
import {
  LayoutDashboard, ScanLine, Search, Bell, Menu, Calendar, Users, FileText,
  MessageSquare, UserPlus, Plus, ArrowRight, X, User, BookOpen,
  Settings, Pencil, Trash2, Heart, CheckCircle, MapPin, Clock,
  ChevronDown, ChevronUp, Shield, Globe, LogOut, Phone, Mail,
  BarChart2, Building, AlertTriangle, Eye, Key, Moon, Sun,
  Download, QrCode, Share2, RefreshCw, Award, Megaphone,
  CreditCard, UserCircle, ClipboardList, ExternalLink, Filter,
  CheckSquare, Square, Tag, Send,
} from "lucide-react";

// ─── CONTEXTS ─────────────────────────────────────────────────────────────────
const ThemeCtx = createContext({ isDark: false, toggle: () => {} });
const useTheme = () => useContext(ThemeCtx);
const ToastCtx = createContext({ add: () => {} });
const useToast = () => useContext(ToastCtx);

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type = "success") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);
  const colors = { success: "bg-emerald-600", error: "bg-rose-600", info: "bg-violet-600" };
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  return (
    <ToastCtx.Provider value={{ add }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 pointer-events-none" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast-enter ${colors[t.type]} text-white text-sm font-medium px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 pointer-events-auto max-w-xs`}>
            <span>{icons[t.type]}</span>{t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ─── DATA ─────────────────────────────────────────────────────────────────────
const UNIVERSITIES = [
  { id: "amity", name: "Amity University", campus: "Noida, UP", clubs: 18, students: 12400, events: 34, logo: "🏛️", active: true },
  { id: "chandigarh", name: "Chandigarh University", campus: "Punjab", clubs: 24, students: 18200, events: 51, logo: "🎓", active: true },
  { id: "manipal", name: "Manipal University", campus: "Karnataka", clubs: 31, students: 14800, events: 62, logo: "📚", active: true },
  { id: "vit", name: "VIT University", campus: "Vellore, TN", clubs: 42, students: 20100, events: 78, logo: "🔬", active: false },
];
const CLUBS_DATA = [
  { id: 1, name: "Tech Society", emoji: "💻", category: "Technology", members: 156, events: 12, following: true, desc: "Building tomorrow's tech leaders through hackathons & workshops", level: "university" },
  { id: 2, name: "TEDx Club", emoji: "🎤", category: "Leadership", members: 89, events: 8, following: false, desc: "Spreading ideas worth sharing across campus", level: "university" },
  { id: 3, name: "Debate Club", emoji: "🎭", category: "Academic", members: 67, events: 15, following: true, desc: "Sharpening minds through competitive debate & public speaking", level: "institute" },
  { id: 4, name: "Cultural Society", emoji: "🎨", category: "Cultural", members: 234, events: 20, following: false, desc: "Celebrating diversity through art, music & dance", level: "university" },
  { id: 5, name: "E-Cell", emoji: "🚀", category: "Business", members: 112, events: 10, following: true, desc: "Nurturing the next generation of entrepreneurs", level: "university" },
  { id: 6, name: "Photography Club", emoji: "📸", category: "Arts", members: 45, events: 6, following: false, desc: "Capturing moments, creating memories", level: "institute" },
  { id: 7, name: "Sports Committee", emoji: "⚽", category: "Sports", members: 180, events: 25, following: false, desc: "Promoting sportsmanship and fitness on campus", level: "university" },
  { id: 8, name: "Music Society", emoji: "🎵", category: "Arts", members: 78, events: 9, following: true, desc: "Harmonizing talent and passion for music", level: "institute" },
];
const EVENTS_DATA = [
  { id: 1, title: "TEDx Amity 2025", club: "TEDx Club", date: "Aug 15, 2025", time: "10:00 AM – 4:00 PM", venue: "Amity Auditorium, Block A", category: "Leadership", spots: 120, registered: 87, emoji: "🎤", desc: "An independently organized TED event where bright minds share ideas worth spreading.", price: 0, status: "published" },
  { id: 2, title: "Hackathon 5.0", club: "Tech Society", date: "Aug 22, 2025", time: "9:00 AM – 9:00 PM", venue: "Innovation Lab, Block C", category: "Tech", spots: 200, registered: 156, emoji: "💻", desc: "A 12-hour coding marathon. Prizes worth ₹50,000 up for grabs.", price: 0, status: "published" },
  { id: 3, title: "Inter-College Debate", club: "Debate Club", date: "Sep 1, 2025", time: "2:00 PM – 6:00 PM", venue: "Seminar Hall 2, Block B", category: "Academic", spots: 60, registered: 42, emoji: "🎭", desc: "A competitive debate tournament open to all Amity students.", price: 100, status: "published" },
  { id: 4, title: "Cultural Fest 2025", club: "Cultural Society", date: "Sep 10, 2025", time: "11:00 AM – 8:00 PM", venue: "Main Amphitheatre", category: "Cultural", spots: 500, registered: 321, emoji: "🎨", desc: "Amity's biggest annual cultural celebration.", price: 250, status: "published" },
  { id: 5, title: "Startup Pitch Day", club: "E-Cell", date: "Sep 18, 2025", time: "1:00 PM – 5:00 PM", venue: "Boardroom 1, Admin Block", category: "Business", spots: 80, registered: 63, emoji: "🚀", desc: "Present your startup idea to a panel of investors and mentors.", price: 0, status: "draft" },
];
const MY_APPS_DATA = [
  { id: 1, event: "TEDx Amity 2025", club: "TEDx Club", date: "Aug 15, 2025", applied: "Jul 20, 2025", status: "approved", attended: true },
  { id: 2, event: "Hackathon 5.0", club: "Tech Society", date: "Aug 22, 2025", applied: "Jul 22, 2025", status: "approved", attended: false },
  { id: 3, event: "Startup Pitch Day", club: "E-Cell", date: "Sep 18, 2025", applied: "Jul 18, 2025", status: "approved", attended: false },
];
const CORE_TEAM_DATA = [
  { id: 1, name: "Vikram Nair", enroll: "A2K21001", role: "President" },
  { id: 2, name: "Sanya Kapoor", enroll: "A2K21034", role: "Vice President" },
  { id: 3, name: "Rohit Kumar", enroll: "A2K22012", role: "Technical Head" },
  { id: 4, name: "Meera Singh", enroll: "A2K22056", role: "Design Lead" },
];
const FOLLOWERS_DATA = [
  { id: 5, name: "Riya Sharma", enroll: "A2K22089" },
  { id: 6, name: "Kabir Mehta", enroll: "A2K22112" },
  { id: 7, name: "Arjun Patel", enroll: "A2K23045" },
  { id: 8, name: "Priya Joshi", enroll: "A2K23078" },
  { id: 9, name: "Devesh Sharma", enroll: "A2K23101" },
];
const REGISTRATIONS_DATA = [
  { id: 1, student: "Riya Sharma", enroll: "A2K22089", event: "Hackathon 5.0", applied: "Jul 22, 2025", status: "approved", attended: false },
  { id: 2, student: "Kabir Mehta", enroll: "A2K22112", event: "Hackathon 5.0", applied: "Jul 23, 2025", status: "approved", attended: false },
  { id: 3, student: "Priya Joshi", enroll: "A2K23078", event: "TEDx Amity 2025", applied: "Jul 20, 2025", status: "approved", attended: true },
  { id: 4, student: "Arjun Patel", enroll: "A2K23045", event: "Cultural Fest 2025", applied: "Jul 18, 2025", status: "approved", attended: false },
  { id: 5, student: "Devesh Sharma", enroll: "A2K23101", event: "Hackathon 5.0", applied: "Jul 24, 2025", status: "approved", attended: false },
];
const MESSAGES_DATA = [
  { id: 1, from: "TEDx Club", avatar: "🎤", message: "You've been registered for TEDx Amity 2025! See you there.", time: "2h ago", unread: true },
  { id: 2, from: "Tech Society", avatar: "💻", message: "Welcome to Hackathon 5.0! Here's your team assignment.", time: "1d ago", unread: true },
  { id: 3, from: "Debate Club", avatar: "🎭", message: "New event posted — check it out!", time: "2d ago", unread: false },
];
const NOTIFICATIONS_DATA = [
  { id: 1, title: "Registration Confirmed", desc: "You're registered for TEDx Amity 2025 ✓", time: "2h ago", read: false, type: "success", emoji: "🎤" },
  { id: 2, title: "New Event: Hackathon 5.0", desc: "Tech Society just posted a new event", time: "5h ago", read: false, type: "event", emoji: "💻" },
  { id: 3, title: "Reminder: Cultural Fest", desc: "Cultural Fest 2025 is in 5 days", time: "1d ago", read: false, type: "reminder", emoji: "🎨" },
  { id: 4, title: "Announcement from Tech Society", desc: "New Python workshop this Saturday 2-5 PM!", time: "2d ago", read: true, type: "announcement", emoji: "📢" },
  { id: 5, title: "Spots filling up!", desc: "Hackathon 5.0 is 78% full — register now", time: "3d ago", read: true, type: "warning", emoji: "⚡" },
];
const ANNOUNCEMENTS_DATA = [
  { id: 1, title: "Python Workshop This Saturday!", content: "We're hosting a beginner-friendly Python workshop this Saturday from 2-5 PM at Innovation Lab. Bring your laptop!", date: "Jul 25, 2025", reach: 156, emoji: "🐍" },
  { id: 2, title: "Hackathon Team Formation Open", content: "Looking for team members for Hackathon 5.0? Fill the form in bio to find partners with matching skills.", date: "Jul 20, 2025", reach: 156, emoji: "🤝" },
  { id: 3, title: "Congratulations to our new Design Lead!", content: "Welcome Meera Singh as our new Design Lead. She'll be heading all our design initiatives going forward.", date: "Jul 15, 2025", reach: 156, emoji: "🎉" },
];
const AUDIT_LOG = [
  { id: 1, action: "Approved", event: "TEDx Amity 2025", club: "TEDx Club", by: "Dr. Priya Kapoor", time: "Jul 20, 2025 · 3:42 PM", color: "emerald" },
  { id: 2, action: "Rejected", event: "Random Workshop", club: "Random Club", by: "Dr. Priya Kapoor", time: "Jul 19, 2025 · 11:20 AM", color: "rose" },
  { id: 3, action: "Approved", event: "Debate Workshop", club: "Debate Club", by: "Dr. Priya Kapoor", time: "Jul 15, 2025 · 9:15 AM", color: "emerald" },
  { id: 4, action: "Approved", event: "Photography Walk", club: "Photography Club", by: "Dr. Priya Kapoor", time: "Jul 10, 2025 · 2:30 PM", color: "emerald" },
];
const RECRUITMENT_DATA = [
  { id: 1, title: "Event Coordinator", open: 2, applied: 5, desc: "Manage logistics for club events" },
  { id: 2, title: "Design Lead", open: 1, applied: 8, desc: "Create posters, banners & social content" },
  { id: 3, title: "Technical Head", open: 1, applied: 3, desc: "Oversee tech infrastructure" },
  { id: 4, title: "PR Manager", open: 2, applied: 6, desc: "Handle outreach & communications" },
];
const PENDING_EVENTS_DATA = [
  { id: 1, title: "Hackathon 5.0", club: "Tech Society", date: "Aug 22, 2025", submitted: "Jul 21", category: "Tech" },
  { id: 2, title: "Cultural Fest 2025", club: "Cultural Society", date: "Sep 10, 2025", submitted: "Jul 19", category: "Cultural" },
];
const PLATFORM_USERS = [
  { id: 1, name: "Aryan Gupta", email: "aryan@amity.edu", role: "student", university: "Amity University", status: "active", joined: "Aug 2024" },
  { id: 2, name: "Dr. Priya Kapoor", email: "priya@amity.edu", role: "faculty", university: "Amity University", status: "active", joined: "Jul 2024" },
  { id: 3, name: "Tech Society", email: "tech@amity.edu", role: "club", university: "Amity University", status: "active", joined: "Jul 2024" },
  { id: 4, name: "Riya Sharma", email: "riya@cu.edu", role: "student", university: "Chandigarh University", status: "active", joined: "Sep 2024" },
  { id: 5, name: "Debate Club VIT", email: "debate@vit.edu", role: "club", university: "VIT University", status: "suspended", joined: "Aug 2024" },
];

const NAV = {
  student: [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "clubs", label: "Explore Clubs", icon: Users },
    { id: "applications", label: "My Applications", icon: FileText },
    { id: "messages", label: "Notifications", icon: Bell },
    { id: "profile", label: "My Profile", icon: UserCircle },
  ],
  club: [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "events", label: "All Events", icon: Calendar },
    { id: "applications", label: "Applications", icon: FileText },
    { id: "announcements", label: "Announcements", icon: Megaphone },
    { id: "profile", label: "Club Profile", icon: Settings },
    { id: "messages", label: "Notifications", icon: Bell },
    { id: "recruitment", label: "Team Recruitment", icon: UserPlus },
  ],
  faculty: [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "eventmgmt", label: "All Events", icon: Calendar },
    { id: "applications", label: "Applications", icon: FileText },
    { id: "audit", label: "Audit Trail", icon: ClipboardList },
    { id: "profile", label: "Update Description", icon: Settings },
    { id: "messages", label: "Notifications", icon: Bell },
    { id: "recruitment", label: "Team Recruitment", icon: UserPlus },
  ],
  techAdmin: [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "universities", label: "Universities", icon: Building },
    { id: "users", label: "User Management", icon: Users },
    { id: "clubs", label: "All Clubs", icon: Globe },
    { id: "analytics", label: "Analytics", icon: BarChart2 },
    { id: "settings", label: "System Settings", icon: Settings },
  ],
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function generateICS(event) {
  const pad = n => String(n).padStart(2,'0');
  const now = new Date();
  const stamp = `${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}T${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}Z`;
  const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//ClubSphere//EN\nBEGIN:VEVENT\nDTSTAMP:${stamp}\nUID:${event.id}@clubsphere\nSUMMARY:${event.title}\nDESCRIPTION:${event.desc}\nLOCATION:${event.venue}\\, Amity University Noida\nDTSTART:20250815T100000\nDTEND:20250815T160000\nEND:VEVENT\nEND:VCALENDAR`;
  const blob = new Blob([ics], { type: 'text/calendar' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${event.title}.ics`; a.click();
  URL.revokeObjectURL(url);
}

// ─── SECURITY HELPERS ─────────────────────────────────────────────────────────
function sanitizeText(v, max = 200) {
  return String(v ?? "")
    .replace(/<[^>]*>?/g, "")                 // strip HTML tags
    .replace(/[\u0000-\u001F\u007F]/g, " ")    // strip control characters
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
const isValidEmail = v => /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(v) && v.length <= 254;
const normalizePhone = v => v.replace(/[\s\-()]/g, "");
const isValidPhone = v => /^(\+91)?[6-9]\d{9}$/.test(normalizePhone(v));
// Prevent CSV/Excel formula injection and escape quotes
const csvCell = v => { let t = String(v ?? "").replace(/"/g, '""'); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t}"`; };

function exportCSV(data, filename) {
  if (!data.length) return;
  const headers = Object.keys(data[0]).join(',');
  const rows = data.map(r => Object.values(r).map(csvCell).join(','));
  const csv = [headers, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function getMapsUrl(venue, university = "") {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(university ? venue + ', ' + university : venue)}`;
}

// ─── SHARED COMPONENTS ────────────────────────────────────────────────────────

function StatusBadge({ status }) {
  const map = { approved:"bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400", pending:"bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400", rejected:"bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400", upcoming:"bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-400", active:"bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400", suspended:"bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400", inactive:"bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400", published:"bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400", draft:"bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400", scheduled:"bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400" };
  return <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${map[status]||"bg-slate-100 text-slate-600"}`}>{status[0].toUpperCase()+status.slice(1)}</span>;
}

function Card({ children, className = "" }) {
  return <div className={`bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-5 ${className}`}>{children}</div>;
}

function StatCard({ label, value, sub, gradient, onClick }) {
  return (
    <div role={onClick?"button":undefined} tabIndex={onClick?0:undefined} onKeyDown={onClick?(e=>e.key==="Enter"&&onClick()):undefined}
      className={`rounded-2xl p-5 text-white ${gradient} ${onClick?"cursor-pointer hover:opacity-90 active:scale-95 transition-all select-none":""}`} onClick={onClick}>
      <p className="text-xs font-medium opacity-75 mb-1">{label}</p>
      <p className="text-3xl font-bold leading-tight">{value}</p>
      {sub && <p className="text-xs opacity-60 mt-1">{sub}</p>}
    </div>
  );
}

function SectionHeader({ title, sub, action, onAction, editing, onToggleEdit }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div>
        <h3 className="font-semibold text-slate-800 dark:text-slate-200">{title}</h3>
        {sub && <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>}
      </div>
      <div className="flex items-center gap-2">
        {action && !editing && <button onClick={onAction} className="text-violet-600 dark:text-violet-400 text-sm flex items-center gap-1 hover:gap-2 transition-all font-medium">{action} <ArrowRight size={14}/></button>}
        {onToggleEdit && <button onClick={onToggleEdit} aria-label={editing?"Done":"Edit"} className={`p-1.5 rounded-lg transition ${editing?"bg-violet-100 text-violet-600 dark:bg-violet-900/40 dark:text-violet-400":"text-slate-300 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 dark:text-slate-600"}`}>{editing?<CheckCircle size={15}/>:<Pencil size={15}/>}</button>}
      </div>
    </div>
  );
}

function AvatarCircle({ name, size = "sm" }) {
  const cls = size==="sm"?"w-9 h-9 text-sm":"w-11 h-11 text-base";
  return <div className={`${cls} rounded-full flex items-center justify-center text-white font-bold flex-shrink-0`} style={{background:"linear-gradient(135deg,#7c3aed,#4f46e5)"}} aria-hidden="true">{name[0]}</div>;
}

function Skeleton({ className="" }) { return <div className={`skeleton-box ${className}`} aria-hidden="true"/>; }

function SkeletonPage() {
  return (
    <div className="space-y-5" aria-busy="true">
      <Skeleton className="h-32 w-full rounded-2xl"/>
      <div className="grid grid-cols-2 gap-3">{[...Array(4)].map((_,i)=><Skeleton key={i} className="h-24 rounded-2xl"/>)}</div>
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-5 space-y-3">
        {[...Array(3)].map((_,i)=><div key={i} className="flex gap-3"><Skeleton className="w-10 h-10 rounded-xl flex-shrink-0"/><div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4"/><Skeleton className="h-3 w-1/2"/></div></div>)}
      </div>
    </div>
  );
}

function EmptyState({ emoji="📭", title, desc, action, onAction }) {
  return (
    <div className="text-center py-12 px-4">
      <div className="text-5xl mb-4">{emoji}</div>
      <p className="font-semibold text-slate-700 dark:text-slate-300 text-lg">{title}</p>
      {desc && <p className="text-sm text-slate-400 dark:text-slate-500 mt-1 max-w-xs mx-auto">{desc}</p>}
      {action && <button onClick={onAction} className="mt-5 bg-violet-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-violet-700 transition">{action}</button>}
    </div>
  );
}

function PageWrapper({ children, pageKey }) { return <div key={pageKey} className="page-enter">{children}</div>; }

// ─── NOTIFICATIONS PANEL ──────────────────────────────────────────────────────

function NotificationsPanel({ onClose, notifs, markRead, markAll }) {
  const { add } = useToast();
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const pushOk = supabaseEnabled && pushSupported();
  useEffect(()=>{ if (pushOk) pushEnabled().then(setPushOn).catch(()=>{}); },[pushOk]);
  const togglePush = async () => {
    setPushBusy(true);
    try {
      if (pushOn) { await disablePush(); setPushOn(false); add("Push notifications off","info"); }
      else {
        const r = await enablePush();
        if (r==="ok") { setPushOn(true); add("Push notifications on 🔔"); }
        else if (r==="denied") add("Notifications are blocked in your browser settings","error");
      }
    } catch { add("Couldn't update push notifications","error"); }
    finally { setPushBusy(false); }
  };
  const unread = notifs.filter(n => !n.read).length;
  const typeColors = { success:"bg-emerald-100 dark:bg-emerald-900/30", event:"bg-violet-100 dark:bg-violet-900/30", reminder:"bg-amber-100 dark:bg-amber-900/30", announcement:"bg-blue-100 dark:bg-blue-900/30", warning:"bg-rose-100 dark:bg-rose-900/30" };
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose}/>
      <div className="fixed right-0 top-0 h-full w-80 bg-white dark:bg-slate-800 border-l border-slate-100 dark:border-slate-700 z-50 shadow-2xl flex flex-col">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-200">Notifications</h3>
            {unread > 0 && <p className="text-xs text-slate-400 mt-0.5">{unread} unread</p>}
          </div>
          <div className="flex items-center gap-2">
            {unread > 0 && <button onClick={markAll} className="text-xs text-violet-600 dark:text-violet-400 font-medium hover:underline">Mark all read</button>}
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1"><X size={18}/></button>
          </div>
        </div>
        {pushOk&&(<div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between flex-shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400">Push notifications</span>
          <button onClick={togglePush} disabled={pushBusy} className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline disabled:opacity-50">{pushOn?"Turn off":"Turn on"}</button>
        </div>)}
        <div className="flex-1 overflow-y-auto">
          {notifs.length === 0 ? <EmptyState emoji="🔔" title="All caught up!" desc="No new notifications."/> : (
            notifs.map(n => (
              <button key={n.id} onClick={() => markRead(n.id)}
                className={`w-full flex items-start gap-3 p-4 border-b border-slate-50 dark:border-slate-700 text-left transition hover:bg-slate-50 dark:hover:bg-slate-700/50 ${!n.read?"":"opacity-60"}`}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${typeColors[n.type]||typeColors.event}`}>{n.emoji}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className={`text-sm font-medium text-slate-800 dark:text-slate-200 ${!n.read?"font-semibold":""}`}>{n.title}</p>
                    {!n.read && <div className="w-2 h-2 rounded-full bg-violet-600 flex-shrink-0 ml-2"/>}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">{n.desc}</p>
                  <p className="text-xs text-slate-400 mt-1">{n.time}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  );
}

// ─── PAYMENT MODAL ────────────────────────────────────────────────────────────

function PaymentModal({ event, onClose, onSuccess }) {
  const [step, setStep] = useState("review"); // review | processing | done
  const [method, setMethod] = useState("upi");
  const { add } = useToast();
  const { profile: payer } = useMyProfile();
  const live = supabaseEnabled;
  const handlePay = async () => {
    if (live) {
      setStep("processing");
      try {
        await payForEvent(event.id, { name: payer.name||undefined, email: payer.email||undefined, contact: payer.phone||undefined });
        setStep("done");
        setTimeout(()=>{ onSuccess(); add("Payment successful! You're registered 🎉"); onClose(); }, 1200);
      } catch (e) {
        setStep("review");
        if (e?.message!=="dismissed") add(e?.message||"Payment failed","error");
      }
      return;
    }
    setStep("processing");
    setTimeout(() => { setStep("done"); setTimeout(() => { onSuccess(); add("Payment successful! You're registered 🎉"); onClose(); }, 1500); }, 2000);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(0,0,0,0.6)"}} onClick={step==="done"?undefined:onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden" onClick={e=>e.stopPropagation()}>
        {step === "done" ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-4"><CheckCircle size={32} className="text-emerald-600"/></div>
            <h3 className="font-bold text-slate-800 dark:text-white text-xl mb-1">Payment Successful!</h3>
            <p className="text-slate-400 text-sm">You're registered for {event.title}</p>
          </div>
        ) : step === "processing" ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-4"><RefreshCw size={28} className="text-violet-600 animate-spin"/></div>
            <h3 className="font-bold text-slate-800 dark:text-white text-lg">Processing Payment…</h3>
            <p className="text-slate-400 text-sm mt-1">Please wait</p>
          </div>
        ) : (
          <>
            <div className="p-5 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 dark:text-white">Complete Payment</h3>
                <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1"><X size={18}/></button>
              </div>
              <div className="mt-3 bg-slate-50 dark:bg-slate-700 rounded-xl p-3 flex items-center gap-3">
                <span className="text-2xl">{event.emoji}</span>
                <div className="flex-1"><p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{event.title}</p><p className="text-xs text-slate-400">{event.club}</p></div>
                <p className="font-bold text-violet-600 dark:text-violet-400">₹{event.price}</p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              {live&&<p className="text-xs text-slate-500 dark:text-slate-400">You'll choose UPI, card or net banking in the secure Razorpay window.</p>}
              <div className={live?"hidden":""}>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wide">Payment Method</p>
                <div className="space-y-2">
                  {[["upi","UPI / QR Code","💳"],["card","Debit / Credit Card","🏦"],["netbanking","Net Banking","🌐"]].map(([id,label,icon])=>(
                    <button key={id} onClick={()=>setMethod(id)} className={`w-full flex items-center gap-3 p-3 rounded-xl border transition ${method===id?"border-violet-400 bg-violet-50 dark:bg-violet-900/20":"border-slate-200 dark:border-slate-600 hover:border-slate-300"}`}>
                      <span className="text-lg">{icon}</span>
                      <span className={`text-sm font-medium ${method===id?"text-violet-700 dark:text-violet-300":"text-slate-700 dark:text-slate-300"}`}>{label}</span>
                      {method===id && <CheckCircle size={16} className="ml-auto text-violet-600 dark:text-violet-400"/>}
                    </button>
                  ))}
                </div>
              </div>
              {!live && method==="upi" && (
                <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3">
                  <label className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 block font-medium">UPI ID</label>
                  <input placeholder="yourname@upi" className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
                </div>
              )}
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">Registration Fee</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">₹{event.price}</span>
              </div>
              <button onClick={handlePay} className="w-full bg-violet-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-violet-700 active:scale-95 transition flex items-center justify-center gap-2">
                <CreditCard size={15}/> Pay ₹{event.price}
              </button>
              <p className="text-center text-xs text-slate-400">🔒 Secured by Razorpay</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── CERTIFICATE MODAL ────────────────────────────────────────────────────────

function CertificateModal({ app, onClose }) {
  const { profile } = useMyProfile();
  const certName = profile.name||'Student';
  const certLine = [profile.enroll,profile.university].filter(Boolean).join(' · ');
  const { add } = useToast();
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 800; canvas.height = 560;
    // Background
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(0, 0, 800, 560);
    // Inner white box
    ctx.fillStyle = '#ffffff';
    ctx.roundRect(30, 30, 740, 500, 16);
    ctx.fill();
    // Border
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 4;
    ctx.roundRect(30, 30, 740, 500, 16);
    ctx.stroke();
    // Top accent
    ctx.fillStyle = '#7c3aed';
    ctx.fillRect(30, 30, 740, 8);
    // Logo
    ctx.fillStyle = '#7c3aed';
    ctx.roundRect(370, 55, 60, 60, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CS', 400, 93);
    // ClubSphere
    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('ClubSphere', 400, 135);
    // Certificate of Participation
    ctx.fillStyle = '#64748b';
    ctx.font = '14px sans-serif';
    ctx.fillText('CERTIFICATE OF PARTICIPATION', 400, 165);
    // Divider
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(120, 185); ctx.lineTo(680, 185); ctx.stroke();
    // This certifies
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText('This is to certify that', 400, 220);
    // Name
    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 36px serif';
    ctx.fillText(certName, 400, 270);
    // Enrollment
    ctx.fillStyle = '#7c3aed';
    ctx.font = '13px sans-serif';
    ctx.fillText(certLine, 400, 300);
    // Participated in
    ctx.fillStyle = '#64748b';
    ctx.font = '15px sans-serif';
    ctx.fillText('successfully participated in', 400, 340);
    // Event name
    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(app.event, 400, 378);
    // Club & Date
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px sans-serif';
    ctx.fillText(`${app.club}  ·  ${app.date}`, 400, 405);
    // Footer line
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(120, 450); ctx.lineTo(680, 450); ctx.stroke();
    // Signature area
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left'; ctx.fillText('Faculty Coordinator', 140, 490);
    ctx.textAlign = 'center'; ctx.fillText('Issued by ClubSphere' + (profile.university ? ' · ' + profile.university : ''), 400, 490);
    ctx.textAlign = 'right'; ctx.fillText(new Date().toLocaleDateString('en-IN'), 660, 490);
  }, [app, certName, certLine]);
  const download = () => {
    const canvas = canvasRef.current;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url; a.download = `Certificate_${app.event.replace(/\s+/g,'_')}.png`; a.click();
    add("Certificate downloaded!");
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(0,0,0,0.7)"}} onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden" onClick={e=>e.stopPropagation()}>
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div><h3 className="font-bold text-slate-800 dark:text-white">Certificate of Participation</h3><p className="text-xs text-slate-400 mt-0.5">{app.event}</p></div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1"><X size={18}/></button>
        </div>
        <div className="p-4 overflow-x-auto">
          <canvas ref={canvasRef} className="w-full rounded-xl border border-slate-200 dark:border-slate-600" style={{maxWidth:"100%"}}/>
        </div>
        <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex gap-3">
          <button onClick={download} className="flex-1 flex items-center justify-center gap-2 bg-violet-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-violet-700 transition">
            <Download size={15}/> Download PNG
          </button>
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

// Events: live from Supabase when configured, hardcoded demo data otherwise
function useEvents() {
  const { add } = useToast();
  const [events, setEvents] = useState(supabaseEnabled ? [] : EVENTS_DATA);
  const [loading, setLoading] = useState(supabaseEnabled);
  const [tick, setTick] = useState(0);
  useEffect(()=>{ const f=()=>setTick(t=>t+1); window.addEventListener("cs:registrations-changed",f); return ()=>window.removeEventListener("cs:registrations-changed",f); },[]);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchEvents().then(r=>{ if (alive) setEvents(r); }).catch(()=>add("Couldn't load events","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[tick]);
  const removeEvent = async (id) => {
    if (supabaseEnabled) { try { await deleteEventDb(id); } catch { add("Couldn't delete event","error"); return false; } }
    setEvents(l=>l.filter(x=>x.id!==id)); return true;
  };
  const addEventRecord = async (ev) => {
    if (supabaseEnabled) {
      try { const created = await createEventDb(ev); setEvents(l=>[created,...l]); return created; }
      catch { add("Couldn't create event","error"); return false; }
    }
    setEvents(l=>[...l,{...ev,id:Date.now(),club:"Tech Society",registered:0,desc:ev.desc||""}]); return true;
  };
  return { events, setEvents, loading, removeEvent, addEventRecord };
}

function useClubs() {
  const { add } = useToast();
  const [clubs, setClubs] = useState(supabaseEnabled ? [] : CLUBS_DATA);
  const [loading, setLoading] = useState(supabaseEnabled);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchClubs().then(r=>{ if (alive) setClubs(r); }).catch(()=>add("Couldn't load clubs","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  const toggleFollowClub = async (id) => {
    const club = clubs.find(c=>c.id===id); if (!club) return null;
    if (supabaseEnabled) { try { await setFollow(id, !club.following); } catch { add("Couldn't update follow","error"); return null; } }
    setClubs(l=>l.map(c=>c.id===id?{...c,following:!c.following,members:c.members+(c.following?-1:1)}:c));
    return !club.following;
  };
  return { clubs, setClubs, loading, toggleFollowClub };
}

function useMyApps() {
  const { add } = useToast();
  const [apps, setApps] = useState(supabaseEnabled ? [] : MY_APPS_DATA);
  const [loading, setLoading] = useState(supabaseEnabled);
  const [tick, setTick] = useState(0);
  useEffect(()=>{ const f=()=>setTick(t=>t+1); window.addEventListener("cs:registrations-changed",f); return ()=>window.removeEventListener("cs:registrations-changed",f); },[]);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchMyApplications().then(r=>{ if (alive) setApps(r); }).catch(()=>add("Couldn't load your applications","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[tick]);
  return { apps, loading };
}

function useUniversities() {
  const { add } = useToast();
  const [unis, setUnis] = useState(supabaseEnabled ? [] : UNIVERSITIES);
  const [loading, setLoading] = useState(supabaseEnabled);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchUniversities().then(r=>{ if (alive) setUnis(r); }).catch(()=>add("Couldn't load universities","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  const addUniversity = async (u) => {
    if (supabaseEnabled) { try { const c = await createUniversityDb(u); setUnis(l=>[...l,c]); return true; } catch { add("Couldn't add university","error"); return false; } }
    setUnis(l=>[...l,{id:Date.now().toString(),...u,logo:u.logo||"🏫",clubs:0,students:0,events:0,active:true}]); return true;
  };
  const toggleUni = async (id) => {
    const u = unis.find(x=>x.id===id); if (!u) return false;
    if (supabaseEnabled) { try { await setUniversityActive(id, !u.active); } catch { add("Couldn't update university","error"); return false; } }
    setUnis(l=>l.map(x=>x.id===id?{...x,active:!x.active}:x)); return true;
  };
  return { unis, loading, addUniversity, toggleUni };
}

function useMyClub() {
  const [club, setClub] = useState(supabaseEnabled ? null : { name: "Tech Society", followers: FOLLOWERS_DATA.length });
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchMyClub().then(c=>{ if (alive) setClub(c); }).catch(()=>{});
    return ()=>{ alive = false; };
  },[]);
  return { club, followers: club?.followers ?? 0 };
}

function useAnnouncements() {
  const { add } = useToast();
  const [items, setItems] = useState(supabaseEnabled ? [] : ANNOUNCEMENTS_DATA);
  const [loading, setLoading] = useState(supabaseEnabled);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchAnnouncements().then(r=>{ if (alive) setItems(r); }).catch(()=>add("Couldn't load announcements","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  const postAnnouncement = async (a) => {
    if (supabaseEnabled) { try { const c = await createAnnouncementDb(a); setItems(l=>[c,...l]); return true; } catch { add("Couldn't post announcement","error"); return false; } }
    setItems(l=>[{id:Date.now(),...a,date:new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}),reach:FOLLOWERS_DATA.length},...l]); return true;
  };
  const removeAnnouncement = async (id) => {
    if (supabaseEnabled) { try { await deleteAnnouncementDb(id); } catch { add("Couldn't delete announcement","error"); return false; } }
    setItems(l=>l.filter(x=>x.id!==id)); return true;
  };
  return { announcements: items, loading, postAnnouncement, removeAnnouncement };
}

function useRoles() {
  const { add } = useToast();
  const [roles, setRoles] = useState(supabaseEnabled ? [] : RECRUITMENT_DATA);
  const [loading, setLoading] = useState(supabaseEnabled);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchRoles().then(r=>{ if (alive) setRoles(r); }).catch(()=>add("Couldn't load roles","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  const addRoleRecord = async (r) => {
    if (supabaseEnabled) { try { const c = await createRoleDb(r); setRoles(l=>[c,...l]); return true; } catch { add("Couldn't post role. No club is assigned to your account yet.","error"); return false; } }
    setRoles(l=>[...l,{id:Date.now(),applied:0,...r}]); return true;
  };
  const removeRole = async (id) => {
    if (supabaseEnabled) { try { await deleteRoleDb(id); } catch { add("Couldn't remove role","error"); return false; } }
    setRoles(l=>l.filter(x=>x.id!==id)); return true;
  };
  return { roles, loading, addRoleRecord, removeRole };
}

function useUsers() {
  const { add } = useToast();
  const [users, setUsers] = useState(supabaseEnabled ? [] : PLATFORM_USERS);
  const [loading, setLoading] = useState(supabaseEnabled);
  const [me, setMe] = useState(null);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    currentUserId().then(id=>{ if (alive) setMe(id); });
    fetchUsers().then(r=>{ if (alive) setUsers(r); }).catch(()=>add("Couldn't load users","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  const toggleUserStatus = async (id) => {
    const u = users.find(x=>x.id===id); if (!u||id===me) return null;
    const next = u.status==="active" ? "suspended" : "active";
    if (supabaseEnabled) { try { await setUserStatus(id, next); logAudit(next==="suspended"?"Suspended user":"Restored user", u.email); } catch { add("Couldn't update user","error"); return null; } }
    setUsers(l=>l.map(x=>x.id===id?{...x,status:next}:x)); return next;
  };
  const changeUserRole = async (id, role) => {
    const u = users.find(x=>x.id===id); if (!u||id===me||u.role===role) return false;
    if (role==="techAdmin"&&!window.confirm(`Give ${u.name} full Tech Admin access?`)) return false;
    if (supabaseEnabled) { try { await updateUserRole(id, role); logAudit(`Changed role to ${role}`, u.email); } catch { add("Couldn't change role","error"); return false; } }
    setUsers(l=>l.map(x=>x.id===id?{...x,role}:x)); return true;
  };
  return { users, loading, me, toggleUserStatus, changeUserRole };
}

function useClubRegistrations() {
  const { add } = useToast();
  const [regs, setRegs] = useState(supabaseEnabled ? [] : REGISTRATIONS_DATA);
  const [loading, setLoading] = useState(supabaseEnabled);
  const [tick, setTick] = useState(0);
  useEffect(()=>{ const f=()=>setTick(t=>t+1); window.addEventListener("cs:registrations-changed",f); return ()=>window.removeEventListener("cs:registrations-changed",f); },[]);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchClubRegistrations().then(r=>{ if (alive) setRegs(r); }).catch(()=>add("Couldn't load registrations","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[tick]);
  const toggleAttendance = async (id) => {
    const r = regs.find(x=>x.id===id); if (!r) return;
    const next = !r.attended;
    setRegs(l=>l.map(x=>x.id===id?{...x,attended:next}:x)); // optimistic
    if (supabaseEnabled) { try { await setAttendedDb(id, next); } catch { setRegs(l=>l.map(x=>x.id===id?{...x,attended:!next}:x)); add("Couldn't save attendance","error"); } }
  };
  const removeRegistration = async (id) => {
    if (supabaseEnabled) { try { await cancelRegistrationDb(id); } catch { add("Couldn't remove registration","error"); return false; } }
    setRegs(l=>l.filter(x=>x.id!==id)); return true;
  };
  return { regs, loading, toggleAttendance, removeRegistration };
}

function useFollowers() {
  const { add } = useToast();
  const [followers, setFollowers] = useState(supabaseEnabled ? [] : FOLLOWERS_DATA);
  const [loading, setLoading] = useState(supabaseEnabled);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchFollowers().then(r=>{ if (alive) setFollowers(r); }).catch(()=>add("Couldn't load followers","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  const removeFollower = async (id) => {
    if (supabaseEnabled) { try { await removeFollowerDb(id); } catch { add("Couldn't remove follower","error"); return false; } }
    setFollowers(l=>l.filter(x=>x.id!==id)); return true;
  };
  return { followers, loading, removeFollower };
}

function useNotifications(enabled) {
  const [notifs, setNotifs] = useState(supabaseEnabled ? [] : NOTIFICATIONS_DATA);
  const reload = useCallback(()=>{ fetchNotifications().then(setNotifs).catch(()=>{}); },[]);
  useEffect(()=>{
    if (!supabaseEnabled||!enabled) return;
    reload();
    let alive = true; let unsub = ()=>{};
    subscribeNotifications(reload).then(u=>{ if (alive) unsub = u; else u(); });
    const t = setInterval(reload, 60000); // safety net if realtime isn't enabled
    return ()=>{ alive = false; unsub(); clearInterval(t); };
  },[enabled,reload]);
  const markRead = (id) => { setNotifs(l=>l.map(x=>x.id===id?{...x,read:true}:x)); if (supabaseEnabled) markNotifRead(id).catch(()=>{}); };
  const markAll = () => { setNotifs(l=>l.map(x=>({...x,read:true}))); if (supabaseEnabled) markAllNotifsRead().catch(()=>{}); };
  return { notifs, markRead, markAll };
}

function useTeam() {
  const { add } = useToast();
  const [team, setTeam] = useState(supabaseEnabled ? [] : CORE_TEAM_DATA);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchTeam().then(r=>{ if (alive) setTeam(r); }).catch(()=>add("Couldn't load core team","error"));
    return ()=>{ alive = false; };
  },[]);
  const addTeamMember = async (m) => {
    if (supabaseEnabled) { try { const c = await addTeamMemberDb(m); setTeam(l=>[...l,c]); return true; } catch { add("Couldn't add member. Is a club linked to your account?","error"); return false; } }
    setTeam(l=>[...l,{id:Date.now(),...m}]); return true;
  };
  const removeTeamMember = async (id) => {
    if (supabaseEnabled) { try { await removeTeamMemberDb(id); } catch { add("Couldn't remove member","error"); return false; } }
    setTeam(l=>l.filter(x=>x.id!==id)); return true;
  };
  return { team, addTeamMember, removeTeamMember };
}

// ─── PLATFORM SETTINGS (shared) ─────────────────────────────────────────────
const SettingsContext = createContext({ settings: DEFAULT_SETTINGS, setSettings: (_s) => {}, reload: () => {} });
const useSettings = () => useContext(SettingsContext);
function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const reload = useCallback(()=>{ if (supabaseEnabled) fetchSettings().then(setSettings).catch(()=>{}); },[]);
  useEffect(()=>{ reload(); },[reload]);
  return <SettingsContext.Provider value={{ settings, setSettings, reload }}>{children}</SettingsContext.Provider>;
}

function MaintenanceScreen({ signedIn, onAdminSignIn, onSignOut }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-sm text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mx-auto mb-4"><AlertTriangle size={30} className="text-amber-600"/></div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">We'll be right back</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-2">ClubSphere is down for maintenance. Please check back shortly.</p>
        {signedIn
          ? <button onClick={onSignOut} className="mt-6 text-sm text-violet-600 dark:text-violet-400 font-medium hover:underline">Sign out</button>
          : <button onClick={onAdminSignIn} className="mt-6 text-sm text-slate-400 hover:text-slate-600 hover:underline">Admin sign in</button>}
      </div>
    </div>
  );
}

// ─── MY PROFILE (shared) ───────────────────────────────────────────────────
const DEMO_PROFILE = {name:"Aryan Gupta",enroll:"A2K22001",branch:"BTech Computer Science",year:"3rd Year",email:"aryan.gupta@amity.edu",phone:"+91 98765 43210",bio:"Passionate about technology and innovation. Core member of Tech Society and TEDx Club.",interests:["Technology","Leadership","Business"],university:"Amity University"};
const EMPTY_PROFILE = {name:"",enroll:"",branch:"",year:"",email:"",phone:"",bio:"",interests:[],university:""};
const ProfileContext = createContext({ profile: DEMO_PROFILE, save: async (_p) => true });
const useMyProfile = () => useContext(ProfileContext);

function ProfileProvider({ session, children }) {
  const { add } = useToast();
  const [profile, setProfile] = useState(supabaseEnabled ? EMPTY_PROFILE : DEMO_PROFILE);
  const signedIn = !!session && !session.isGuest;
  useEffect(()=>{
    if (!supabaseEnabled) return;
    if (!signedIn) { setProfile(EMPTY_PROFILE); return; }
    let alive = true;
    fetchMyProfile().then(r=>{ if (alive&&r) setProfile(r); }).catch(()=>{});
    return ()=>{ alive = false; };
  },[signedIn, session?.role]);
  const save = async (next) => {
    const clean = { name:sanitizeText(next.name,80), enroll:sanitizeText(next.enroll,30), branch:sanitizeText(next.branch,80), year:sanitizeText(next.year,30), bio:sanitizeText(next.bio,500), interests:(next.interests||[]).slice(0,10).map(i=>sanitizeText(i,30)) };
    if (supabaseEnabled) { try { await saveMyProfile(clean); } catch { add("Couldn't save profile","error"); return false; } }
    setProfile(p=>({...p,...clean})); return true;
  };
  return <ProfileContext.Provider value={{ profile, save }}>{children}</ProfileContext.Provider>;
}

// ─── EVENT DETAIL MODAL ───────────────────────────────────────────────────────

function EventDetailModal({ event, onClose, isGuest, onLoginRequired }) {
  const { profile: viewer } = useMyProfile();
  const { add } = useToast();
  const [showPayment, setShowPayment] = useState(false);
  const [liveReg, setLiveReg] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(()=>{ if (supabaseEnabled&&!isGuest) getMyRegistration(event.id).then(r=>setLiveReg(!!r)).catch(()=>{}); },[event.id,isGuest]);
  const isRegistered = supabaseEnabled ? liveReg : MY_APPS_DATA.some(a => a.event===event.title);
  const pct = Math.round((event.registered/event.spots)*100);
  const full = event.registered>=event.spots;
  const saveRegistration = async (paid) => {
    if (!supabaseEnabled) return true;
    setBusy(true);
    try { await registerForEvent(event.id, paid); setLiveReg(true); window.dispatchEvent(new Event("cs:registrations-changed")); return true; }
    catch (e) { add(/full/i.test(e?.message||"")?"This event is full":"Couldn't register. You may already be registered.","error"); return false; }
    finally { setBusy(false); }
  };
  const handleRegister = async () => {
    if (busy) return;
    if (full) { add("This event is full","error"); return; }
    if (event.price > 0) { setShowPayment(true); return; }
    if (await saveRegistration(false)) { add(`Registered for ${event.title}! 🎉`); onClose(); }
  };
  const handleICS = () => { generateICS(event); add("Calendar event downloaded (.ics)","info"); };
  return (
    <>
      {showPayment && <PaymentModal event={event} onClose={()=>setShowPayment(false)} onSuccess={()=>{ if (supabaseEnabled) { setLiveReg(true); window.dispatchEvent(new Event("cs:registrations-changed")); } onClose(); }}/>}
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" style={{background:"rgba(0,0,0,0.6)"}} onClick={onClose}>
        <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={e=>e.stopPropagation()}>
          {event.poster_url&&<img src={event.poster_url} alt={`${event.title} poster`} loading="lazy" className="w-full max-h-52 object-cover"/>}
          <div className="p-5 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center text-2xl flex-shrink-0">{event.emoji}</div>
                <div><h3 className="font-bold text-slate-800 dark:text-white text-lg leading-tight">{event.title}</h3><p className="text-sm text-slate-400 mt-0.5">{event.club}</p></div>
              </div>
              <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 flex-shrink-0"><X size={18}/></button>
            </div>
          </div>
          <div className="p-5 space-y-4 max-h-96 overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400 mb-0.5 flex items-center gap-1"><Calendar size={10}/>Date</p><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{event.date}</p></div>
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400 mb-0.5 flex items-center gap-1"><Clock size={10}/>Time</p><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{event.time}</p></div>
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3 col-span-2">
                <p className="text-xs text-slate-400 mb-0.5 flex items-center gap-1"><MapPin size={10}/>Venue</p>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{event.venue}</p>
                  <a href={getMapsUrl(event.venue, viewer.university)} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:underline ml-2 flex-shrink-0"><ExternalLink size={11}/>Maps</a>
                </div>
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400 mb-1">About</p><p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{event.desc}</p></div>
            <div>
              <div className="flex justify-between text-xs text-slate-500 mb-1.5"><span>Spots filled</span><span className="font-semibold text-slate-700 dark:text-slate-300">{event.registered}/{event.spots} ({pct}%)</span></div>
              <div className="w-full bg-slate-100 dark:bg-slate-600 rounded-full h-2"><div className={`h-2 rounded-full transition-all ${pct>80?"bg-rose-500":pct>50?"bg-amber-500":"bg-violet-500"}`} style={{width:`${pct}%`}}/></div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 px-2.5 py-0.5 rounded-full font-medium">{event.category}</span>
              {event.price > 0 && <span className="text-xs bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1"><Tag size={10}/>₹{event.price}</span>}
              <button onClick={handleICS} className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-violet-600 transition ml-auto"><Calendar size={12}/>Add to Calendar</button>
            </div>
          </div>
          <div className="p-5 border-t border-slate-100 dark:border-slate-700 flex gap-3">
            {isGuest ? (
              <button onClick={onLoginRequired} className="flex-1 bg-violet-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-violet-700 transition flex items-center justify-center gap-2"><Key size={15}/>Sign in to Register</button>
            ) : isRegistered ? (
              <div className="flex-1 flex items-center justify-center gap-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 py-3 rounded-xl font-semibold text-sm border border-emerald-200 dark:border-emerald-800"><CheckCircle size={16}/>You're Registered</div>
            ) : (
              <button onClick={handleRegister} className="flex-1 bg-violet-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-violet-700 active:scale-95 transition flex items-center justify-center gap-2">
                {event.price > 0 ? <><CreditCard size={15}/>Register · ₹{event.price}</> : "Register Now"}
              </button>
            )}
            <button onClick={()=>{navigator.share?.({title:event.title,text:event.desc})||add("Link copied!","info");}} className="p-3 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"><Share2 size={16}/></button>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── QR TICKET MODAL ─────────────────────────────────────────────────────────

function QRTicketModal({ app, onClose }) {
  const { add } = useToast();
  const { profile } = useMyProfile();
  const [qr, setQr] = useState("");
  const active = !supabaseEnabled || app.status==="approved";
  useEffect(()=>{ QRCode.toDataURL(`CS1:${app.id}`,{margin:1,width:360,errorCorrectionLevel:"M"}).then(setQr).catch(()=>{}); },[app.id]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(0,0,0,0.6)"}} onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-xs shadow-2xl overflow-hidden" onClick={e=>e.stopPropagation()}>
        <div className="p-5 text-center border-b border-slate-100 dark:border-slate-700">
          <button onClick={onClose} className="absolute top-4 right-4 text-slate-400"><X size={18}/></button>
          <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 mb-1 uppercase tracking-wide">Event Ticket</p>
          <h3 className="font-bold text-slate-800 dark:text-white">{app.event}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{app.club} · {app.date}</p>
        </div>
        <div className="p-6 flex flex-col items-center">
          <div className={`bg-white p-2 rounded-2xl mb-4 ${active?"":"opacity-30"}`}>{qr?<img src={qr} alt={`Ticket QR code for ${app.event}`} className="w-44 h-44"/>:<div className="w-44 h-44 animate-pulse bg-slate-100 rounded-xl"/>}</div>
          {!active&&<p className="text-xs text-amber-600 dark:text-amber-400 mb-3 text-center">This ticket isn't active yet. Payment is pending.</p>}
          <p className="text-xs text-slate-400 mb-1">Enrollment No.</p>
          <p className="font-mono font-bold text-slate-800 dark:text-white text-lg">{profile.enroll||"—"}</p>
          <p className="text-xs text-slate-400 mt-3 text-center">Show this QR at the venue for entry</p>
          {active&&qr&&<a href={qr} download={`clubsphere-ticket-${String(app.id).slice(0,8)}.png`} className="mt-4 flex items-center gap-2 text-sm text-violet-600 dark:text-violet-400 font-medium hover:underline"><Download size={14}/>Download QR</a>}
        </div>
      </div>
    </div>
  );
}

// ─── TICKET SCANNER (club admin check-in) ─────────────────────────────────────
function TicketScanner({ onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const busy = useRef(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [count, setCount] = useState(0);
  useEffect(()=>{
    let stream = null, raf = 0, stopped = false, last = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      if (now-last<120||busy.current) return;
      last = now;
      const v = videoRef.current, c = canvasRef.current;
      if (!v||!c||v.readyState<2||!v.videoWidth) return;
      const w = Math.min(640, v.videoWidth), h = Math.round(w*v.videoHeight/v.videoWidth);
      c.width = w; c.height = h;
      const ctx = c.getContext("2d",{willReadFrequently:true});
      ctx.drawImage(v,0,0,w,h);
      const code = jsQR(ctx.getImageData(0,0,w,h).data, w, h, {inversionAttempts:"dontInvert"});
      if (!code?.data) return;
      busy.current = true;
      checkInRegistration(code.data).then(r=>{
        setResult(r);
        if (r.ok) { setCount(n=>n+1); window.dispatchEvent(new Event("cs:registrations-changed")); }
        setTimeout(()=>{ setResult(null); busy.current = false; }, 2200);
      });
    };
    (async ()=>{
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:"environment" } }, audio:false });
        if (stopped) { stream.getTracks().forEach(t=>t.stop()); return; }
        videoRef.current.srcObject = stream; await videoRef.current.play(); tick();
      } catch { setError("Camera access was blocked. Allow camera permission in your browser settings to scan tickets."); }
    })();
    return ()=>{ stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach(t=>t.stop()); };
  },[]);
  return (
    <div className="fixed inset-0 z-[90] bg-black flex flex-col" role="dialog" aria-modal="true" aria-label="Scan tickets">
      <div className="flex items-center justify-between p-4 text-white">
        <div><p className="font-semibold">Scan tickets</p><p className="text-xs text-white/60">{count} checked in this session</p></div>
        <button onClick={onClose} aria-label="Close scanner" className="p-2 rounded-lg bg-white/10"><X size={18}/></button>
      </div>
      <div className="relative flex-1 flex items-center justify-center overflow-hidden">
        {error ? <p className="text-white/80 text-sm text-center px-8">{error}</p> : <>
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover"/>
          <div className="absolute w-60 h-60 border-2 border-white/70 rounded-2xl pointer-events-none"/>
        </>}
        <canvas ref={canvasRef} className="hidden"/>
        {result&&(
          <div role="status" aria-live="assertive" className={`absolute bottom-8 left-4 right-4 rounded-2xl p-4 text-white shadow-2xl ${result.ok?"bg-emerald-600":result.already?"bg-amber-600":"bg-rose-600"}`}>
            <p className="font-bold">{result.message}</p>
            {result.student&&<p className="text-sm text-white/90 mt-0.5">{result.student}{result.event?` · ${result.event}`:""}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── AUTH SCREENS ─────────────────────────────────────────────────────────────

function UniversitySelector({ onSelect }) {
  const { isDark } = useTheme();
  const { unis, loading: uniLoading } = useUniversities();
  const bg = isDark ? "bg-slate-950" : "bg-slate-50";
  return (
    <div className={`min-h-screen flex flex-col items-center justify-center p-6 ${bg}`}>
      <div className="mb-8 text-center">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-black text-2xl mx-auto mb-4 shadow-lg" style={{background:"linear-gradient(135deg,#7c3aed,#4f46e5)"}}>CS</div>
        <h1 className={`text-3xl font-black tracking-tight ${isDark?"text-white":"text-slate-900"}`}>ClubSphere</h1>
        <p className={`mt-2 text-sm ${isDark?"text-slate-400":"text-slate-500"}`}>Select your university to get started</p>
      </div>
      <div className="w-full max-w-sm space-y-3">
        {supabaseEnabled&&!uniLoading&&unis.length===0&&<p className={`text-sm text-center ${isDark?"text-slate-400":"text-slate-500"}`}>No universities have been added yet.</p>}
        {unis.map(u => (
          <button key={u.id} onClick={()=>u.active&&onSelect(u)} disabled={!u.active}
            className={`w-full flex items-center gap-4 p-4 rounded-2xl border shadow-sm text-left transition-all ${u.active?isDark?"bg-slate-800 border-slate-700 hover:border-violet-500 hover:shadow-md":"bg-white border-slate-100 hover:border-violet-300 hover:shadow-md":isDark?"bg-slate-900 border-slate-800 opacity-50 cursor-not-allowed":"bg-white border-slate-100 opacity-50 cursor-not-allowed"}`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 ${isDark?"bg-slate-700":"bg-violet-50"}`}>{u.logo}</div>
            <div className="flex-1 min-w-0"><p className={`font-semibold ${isDark?"text-white":"text-slate-800"}`}>{u.name}</p><p className={`text-xs mt-0.5 ${isDark?"text-slate-400":"text-slate-400"}`}>{u.campus} · {u.clubs} clubs</p></div>
            {u.active?<ArrowRight size={16} className="text-slate-300 flex-shrink-0"/>:<span className="text-xs text-slate-400 flex-shrink-0">Soon</span>}
          </button>
        ))}
      </div>
      <p className={`mt-6 text-xs ${isDark?"text-slate-500":"text-slate-400"}`}>University not listed? <button className="text-violet-500 font-semibold hover:underline">Request access →</button></p>
    </div>
  );
}

function AuthScreen({ university, onAuth, onGuest, onBack }) {
  const { isDark } = useTheme();
  const [tab, setTab] = useState("email");
  const [value, setValue] = useState("");
  const [step, setStep] = useState("input");
  const [otp, setOtp] = useState("");
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const { settings } = useSettings();
  useEffect(()=>{ if (supabaseEnabled&&tab==="email"&&!settings.otpEmail&&settings.otpSMS) setTab("phone"); else if (supabaseEnabled&&tab==="phone"&&!settings.otpSMS&&settings.otpEmail) setTab("email"); },[settings,tab]);
  useEffect(()=>{ if (cooldown<=0) return; const t=setTimeout(()=>setCooldown(c=>c-1),1000); return ()=>clearTimeout(t); },[cooldown]);
  const bg = isDark?"bg-slate-950":"bg-slate-50";
  const surface = isDark?"bg-slate-800 border-slate-700":"bg-white border-slate-200";
  const text = isDark?"text-white":"text-slate-800";
  const muted = isDark?"text-slate-400":"text-slate-400";
  const inputCls = `w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 ${isDark?"bg-slate-700 border-slate-600 text-white placeholder:text-slate-500":"bg-white border-slate-200 text-slate-800"}`;
  const handleSend = () => {
    if (loading) return;
    if (cooldown>0){setError(`Please wait ${cooldown}s before requesting another OTP`);return;}
    const v = sanitizeText(value,254);
    if (!v){setError(`Enter your ${tab==="email"?"email":"phone"}`);return;}
    if (tab==="email"&&!isValidEmail(v)){setError("Enter a valid email address");return;}
    if (tab!=="email"&&!isValidPhone(v)){setError("Enter a valid 10-digit mobile number");return;}
    setValue(v); setError(""); setLoading(true);
    const done = ()=>{setLoading(false);setStep("otp");setOtp("");setCooldown(60);};
    if (supabaseEnabled) {
      sendOtp(tab==="email"?"email":"phone", v).then(({error})=>{ if (error){setLoading(false);setError(friendlyAuthError(error));return;} done(); });
      return;
    }
    setTimeout(done,1000);
  };
  const handleVerify = () => {
    if (loading) return;
    if (otp.length<(supabaseEnabled?6:4)){setError("Enter the OTP sent to you");return;}
    setError(""); setLoading(true);
    if (supabaseEnabled) {
      verifyOtp(tab==="email"?"email":"phone", value, otp).then(async ({data,error})=>{
        if (error||!data?.user){setLoading(false);setError(friendlyAuthError(error));return;}
        const profile = await getProfile(data.user.id);
        if (profile?.status==="suspended"){ await signOut(); setLoading(false); setError("This account has been suspended. Contact your university admin."); return; }
        if (profile&&!profile.university_id&&typeof university?.id==="string"&&university.id.length===36) setMyUniversity(university.id).catch(()=>{});
        setLoading(false);
        onAuth(profile?.role||"student"); // role is assigned in the database, not chosen by the user
      });
      return;
    }
    setTimeout(()=>{setLoading(false);setShowRolePicker(true);},800);
  };
  const roles = [{id:"student",label:"Student",icon:User,desc:"Explore & register for events"},{id:"club",label:"Club Admin",icon:Users,desc:"Manage your club & events"},{id:"faculty",label:"Faculty Coordinator",icon:BookOpen,desc:"Oversee and approve events"},{id:"techAdmin",label:"Tech Admin",icon:Shield,desc:"Platform-level administration"}];
  if (showRolePicker) return (
    <div className={`min-h-screen flex flex-col items-center justify-center p-6 ${bg}`}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-6"><div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 ${isDark?"bg-emerald-900/40":"bg-emerald-100"}`}><CheckCircle size={24} className="text-emerald-500"/></div><h2 className={`text-xl font-bold ${text}`}>Verified!</h2><p className={`text-sm mt-1 ${muted}`}>Select your role</p></div>
        <div className="space-y-3">{roles.map(r=>{const Icon=r.icon;return(<button key={r.id} onClick={()=>onAuth(r.id)} className={`w-full flex items-center gap-4 p-4 rounded-2xl border shadow-sm hover:border-violet-400 hover:shadow-md transition text-left ${surface}`}><div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isDark?"bg-violet-900/40":"bg-violet-50"}`}><Icon size={18} className="text-violet-500"/></div><div className="flex-1"><p className={`font-semibold ${text}`}>{r.label}</p><p className={`text-xs mt-0.5 ${muted}`}>{r.desc}</p></div><ArrowRight size={15} className="text-slate-400"/></button>);})}</div>
      </div>
    </div>
  );
  return (
    <div className={`min-h-screen flex flex-col items-center justify-center p-6 ${bg}`}>
      <div className="w-full max-w-sm">
        <button onClick={onBack} className={`flex items-center gap-1.5 text-sm mb-6 transition ${isDark?"text-slate-500 hover:text-slate-300":"text-slate-400 hover:text-slate-600"}`}>← Back</button>
        <div className="text-center mb-7"><div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 text-2xl ${isDark?"bg-slate-800":"bg-violet-50"}`}>{university.logo}</div><h2 className={`text-xl font-bold ${text}`}>{university.name}</h2><p className={`text-sm mt-1 ${muted}`}>{step==="input"?"Sign in to your account":"Enter the OTP we sent you"}</p></div>
        {step==="input"?(
          <div className="space-y-4">
            <div className={`flex p-1 rounded-xl ${isDark?"bg-slate-800":"bg-slate-100"}`}>{[["email","Email",Mail],["phone","Phone",Phone]].filter(([id])=>!supabaseEnabled||(id==="email"?settings.otpEmail:settings.otpSMS)).map(([id,label,Icon])=>(<button key={id} onClick={()=>{setTab(id);setValue("");setError("");}} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition ${tab===id?isDark?"bg-slate-700 text-white shadow":"bg-white text-slate-800 shadow-sm":isDark?"text-slate-500":"text-slate-500"}`}><Icon size={14}/>{label}</button>))}</div>
            <div><input value={value} onChange={e=>{setValue(e.target.value);setError("");}} placeholder={tab==="email"?"College email address":"+91 phone number"} className={inputCls}/>{error&&<p className="text-xs text-rose-500 mt-1.5 flex items-center gap-1"><AlertTriangle size={11}/>{error}</p>}</div>
            <button onClick={handleSend} disabled={loading} className="w-full bg-violet-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-violet-700 transition disabled:opacity-60 flex items-center justify-center gap-2">{loading?<><RefreshCw size={14} className="animate-spin"/>Sending…</>:"Send OTP"}</button>
            <div className="flex items-center gap-3"><div className="flex-1 h-px bg-slate-200 dark:bg-slate-700"/><span className={`text-xs ${muted}`}>or</span><div className="flex-1 h-px bg-slate-200 dark:bg-slate-700"/></div>
            {(!supabaseEnabled||settings.guestBrowse)&&<button onClick={onGuest} className={`w-full border py-3 rounded-xl font-medium text-sm transition flex items-center justify-center gap-2 ${isDark?"border-slate-700 text-slate-300 hover:bg-slate-800":"border-slate-200 text-slate-600 hover:bg-slate-50"}`}><Eye size={15}/>Browse as Guest</button>}
            <p className={`text-center text-xs ${muted}`}>Guests can view events but cannot register</p>
          </div>
        ):(
          <div className="space-y-4">
            <div className={`rounded-xl px-4 py-3 text-sm text-center ${isDark?"bg-violet-900/30 text-violet-300":"bg-violet-50 text-violet-700"}`}>OTP sent to <span className="font-semibold">{value}</span></div>
            <div><input value={otp} onChange={e=>{setOtp(e.target.value.replace(/\D/g,"").slice(0,6));setError("");}} placeholder="Enter 6-digit OTP" className={`${inputCls} text-center tracking-widest font-bold text-lg`}/>{error&&<p className="text-xs text-rose-500 mt-1.5 flex items-center gap-1 justify-center"><AlertTriangle size={11}/>{error}</p>}</div>
            <button onClick={handleVerify} disabled={loading} className="w-full bg-violet-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-violet-700 transition disabled:opacity-60 flex items-center justify-center gap-2">{loading?<><RefreshCw size={14} className="animate-spin"/>Verifying…</>:"Verify & Continue"}</button>
            <button onClick={()=>setStep("input")} className={`w-full text-sm transition ${isDark?"text-slate-500 hover:text-slate-300":"text-slate-400 hover:text-slate-600"}`}>← Change {tab==="email"?"email":"number"}</button>
            <p className={`text-center text-xs ${muted}`}>Didn't receive it? {cooldown>0?<span className="font-medium">Resend in {cooldown}s</span>:<button onClick={handleSend} disabled={loading} className="text-violet-500 font-medium hover:underline disabled:opacity-60">Resend OTP</button>}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function GuestBanner({ onLogin }) {
  return (
    <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800 px-4 py-2.5 flex items-center gap-3">
      <Eye size={15} className="text-amber-600 dark:text-amber-400 flex-shrink-0"/>
      <p className="text-xs text-amber-700 dark:text-amber-300 flex-1 font-medium">Browsing as guest — <button className="underline" onClick={onLogin}>Sign in</button> to register</p>
      <button onClick={onLogin} className="text-xs bg-amber-600 text-white px-3 py-1 rounded-lg font-medium hover:bg-amber-700 transition flex-shrink-0">Sign in</button>
    </div>
  );
}

// ─── STUDENT PAGES ────────────────────────────────────────────────────────────

function StudentDashboard({ setPage, isGuest, onLoginRequired, unread=0 }) {
  const { profile: me } = useMyProfile();
  const { events } = useEvents();
  const { apps } = useMyApps();
  const { clubs: dashClubs } = useClubs();
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(()=>{const t=setTimeout(()=>setLoading(false),900);return()=>clearTimeout(t);},[]);
  if (loading) return <SkeletonPage/>;
  return (
    <div className="space-y-5">
      {selectedEvent&&<EventDetailModal event={selectedEvent} onClose={()=>setSelectedEvent(null)} isGuest={isGuest} onLoginRequired={onLoginRequired}/>}
      <div className="rounded-2xl p-6 text-white" style={{background:"linear-gradient(135deg,#1e1b4b 0%,#4c1d95 100%)"}}>
        <p className="text-violet-300 text-sm font-medium mb-1">{isGuest?"👀 Browsing as guest":"Good morning 👋"}</p>
        <h2 className="text-2xl font-bold mb-1">{isGuest?"Welcome to ClubSphere":`Welcome back, ${(me.name||"").split(" ")[0]||"there"}`}</h2>
        <p className="text-indigo-200 text-sm">{isGuest?"Sign in to register and follow clubs":`${events.filter(e=>e.status==="published").length} upcoming events · ${apps.length} registrations`}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="All Clubs" value={String(dashClubs.length)} sub="Tap to explore" gradient="bg-gradient-to-br from-violet-500 to-indigo-700" onClick={()=>setPage("clubs")}/>
        <StatCard label="Registrations" value={isGuest?"—":String(apps.length)} sub={isGuest?"Sign in":"Tap to view"} gradient="bg-gradient-to-br from-amber-400 to-orange-500" onClick={isGuest?onLoginRequired:()=>setPage("applications")}/>
        <StatCard label="Clubs Followed" value={isGuest?"—":String(dashClubs.filter(c=>c.following).length)} sub={isGuest?"Sign in":"Tap to explore"} gradient="bg-gradient-to-br from-emerald-400 to-teal-600" onClick={isGuest?onLoginRequired:()=>setPage("clubs")}/>
        <StatCard label="Unread Notifications" value={isGuest?"—":String(unread)} sub={isGuest?"Sign in":"Tap to open"} gradient="bg-gradient-to-br from-rose-400 to-pink-600" onClick={isGuest?onLoginRequired:()=>setPage("messages")}/>
      </div>
      <Card>
        <SectionHeader title="Upcoming Events" action="See all" onAction={()=>setPage("clubs")}/>
        {events.filter(e=>e.status==="published").slice(0,3).map(e=>(
          <button key={e.id} onClick={()=>setSelectedEvent(e)} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-900/20 active:scale-98 transition text-left group">
            <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center text-xl flex-shrink-0 group-hover:scale-105 transition-transform">{e.emoji}</div>
            <div className="flex-1 min-w-0"><p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{e.title}</p><p className="text-xs text-slate-400">{e.club} · {e.date}{e.price>0?` · ₹${e.price}`:""}</p></div>
            <div className="flex items-center gap-2 flex-shrink-0"><StatusBadge status="upcoming"/><ArrowRight size={14} className="text-slate-300 group-hover:text-violet-500 transition"/></div>
          </button>
        ))}
      </Card>
      {!isGuest&&(
        <Card>
          <SectionHeader title="My Applications" action="See all" onAction={()=>setPage("applications")}/>
          {apps.length===0&&<p className="text-sm text-slate-400 px-3 py-2">No registrations yet. Pick an event above.</p>}
          {apps.map(a=>(
            <div key={a.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
              <div><p className="text-sm font-medium text-slate-800 dark:text-slate-200">{a.event}</p><p className="text-xs text-slate-400">{a.club} · Applied {a.applied}</p></div>
              <StatusBadge status={a.status}/>
            </div>
          ))}
        </Card>
      )}
      {isGuest&&(
        <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 rounded-2xl p-5 text-center">
          <Key size={24} className="text-violet-600 dark:text-violet-400 mx-auto mb-3"/>
          <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Sign in to do more</p>
          <p className="text-xs text-slate-400 mb-3">Register for events, follow clubs, get notifications</p>
          <button onClick={onLoginRequired} className="bg-violet-600 text-white px-6 py-2 rounded-xl text-sm font-semibold hover:bg-violet-700 transition">Sign In</button>
        </div>
      )}
    </div>
  );
}

function StudentProfile() {
  const { apps } = useMyApps();
  const { clubs } = useClubs();
  const [editing, setEditing] = useState(false);
  const { profile, save } = useMyProfile();
  const [info, setInfo] = useState(profile);
  useEffect(()=>{ if (!editing) setInfo(profile); },[profile,editing]);
  const { add } = useToast();
  const interests = ["Technology","Leadership","Academic","Cultural","Business","Arts","Sports"];
  const toggleInterest = (i) => setInfo(s=>({...s,interests:s.interests.includes(i)?s.interests.filter(x=>x!==i):[...s.interests,i]}));
  const inputCls = "w-full border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200";
  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">My Profile</h2><p className="text-slate-400 text-sm">Manage your personal information</p></div>
      <Card>
        <div className="flex items-center gap-4 mb-5 pb-5 border-b border-slate-100 dark:border-slate-700">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-2xl font-bold flex-shrink-0" style={{background:"linear-gradient(135deg,#7c3aed,#4f46e5)"}}>{(info.name||"?").trim().charAt(0).toUpperCase()}</div>
          <div className="flex-1">
            <p className="font-bold text-slate-800 dark:text-white text-lg">{info.name}</p>
            <p className="text-slate-400 text-sm">{info.enroll} · {info.branch}</p>
            <p className="text-xs text-violet-600 dark:text-violet-400 font-medium mt-0.5">{[info.year,profile.university].filter(Boolean).join(" · ")||"—"}</p>
          </div>
          <button onClick={async ()=>{ if(!editing){setEditing(true);return;} if(!sanitizeText(info.name,80)){add("Name is required","error");return;} if(await save(info)){setEditing(false);add("Profile saved!");} }} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-300 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
        </div>
        <div className="space-y-4">
          {[["Full Name","name"],["Enrollment No.","enroll"],["Branch","branch"],["Year","year"],["Email","email"],["Phone","phone"]].map(([label,key])=>(
            <div key={key}><label className="text-xs text-slate-400 mb-1.5 block font-medium">{label}</label>{editing&&!(supabaseEnabled&&(key==="email"||key==="phone"))?<input value={info[key]} onChange={e=>setInfo(i=>({...i,[key]:e.target.value}))} className={inputCls}/>:<p className="text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl">{info[key]||"—"}</p>}</div>
          ))}
          <div><label className="text-xs text-slate-400 mb-1.5 block font-medium">Bio</label>{editing?<textarea rows={3} value={info.bio} onChange={e=>setInfo(i=>({...i,bio:e.target.value}))} className={`${inputCls} resize-none`}/>:<p className="text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl leading-relaxed">{info.bio}</p>}</div>
          <div>
            <label className="text-xs text-slate-400 mb-1.5 block font-medium">Interests</label>
            <div className="flex flex-wrap gap-2">
              {interests.map(i=>(
                <button key={i} onClick={()=>editing&&toggleInterest(i)} className={`px-3 py-1.5 rounded-full text-sm font-medium transition border ${info.interests.includes(i)?"bg-violet-600 text-white border-violet-600":"bg-slate-50 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-600"} ${editing?"cursor-pointer hover:opacity-80":"cursor-default"}`}>{i}</button>
              ))}
            </div>
          </div>
        </div>
      </Card>
      <Card>
        <SectionHeader title="Activity Summary"/>
        <div className="grid grid-cols-3 gap-3">
          {[["Events Attended",String(apps.filter(a=>a.attended).length),"🎤"],["Clubs Followed",String(clubs.filter(c=>c.following).length),"💫"],["Certificates",String(apps.filter(a=>a.attended).length),"🏆"]].map(([label,val,emoji])=>(
            <div key={label} className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3 text-center">
              <p className="text-2xl mb-1">{emoji}</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-200">{val}</p>
              <p className="text-xs text-slate-400 mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function ExploreClubs({ isGuest, onLoginRequired }) {
  const { profile: viewer } = useMyProfile();
  const { events } = useEvents();
  const { clubs, toggleFollowClub, loading: clubsLoading } = useClubs();
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("All");
  const [level, setLevel] = useState("all");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const { add } = useToast();
  useEffect(()=>{const t=setTimeout(()=>setLoading(false),700);return()=>clearTimeout(t);},[]);
  const cats = ["All","Technology","Leadership","Academic","Cultural","Business","Arts","Sports"];
  const filtered = clubs.filter(c=>(cat==="All"||c.category===cat)&&(level==="all"||c.level===level)&&c.name.toLowerCase().includes(search.toLowerCase()));
  const toggleFollow = async (id,name) => { if(isGuest){onLoginRequired();return;} const nowFollowing = await toggleFollowClub(id); if (nowFollowing===null) return; add(nowFollowing?`Now following ${name}! 🎉`:`Unfollowed ${name}`); };
  if (loading||clubsLoading) return <SkeletonPage/>;
  return (
    <div className="space-y-5">
      {selectedEvent&&<EventDetailModal event={selectedEvent} onClose={()=>setSelectedEvent(null)} isGuest={isGuest} onLoginRequired={onLoginRequired}/>}
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Explore Clubs</h2><p className="text-slate-400 text-sm">Discover all {clubs.length} club{clubs.length!==1?"s":""}{viewer.university?` at ${viewer.university}`:""}</p></div>
      <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search clubs…" className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"/></div>
      <div className="flex gap-2">{[["all","All"],["university","University"],["institute","Institute"]].map(([val,label])=>(<button key={val} onClick={()=>setLevel(val)} className={`px-3 py-1.5 rounded-full text-xs font-semibold transition border ${level===val?"bg-indigo-950 dark:bg-violet-600 text-white border-transparent":"bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-600 hover:border-slate-300"}`}>{label}</button>))}</div>
      <div className="flex gap-2 flex-wrap">{cats.map(c=>(<button key={c} onClick={()=>setCat(c)} className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${cat===c?"bg-violet-600 text-white":"bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"}`}>{c}</button>))}</div>
      {filtered.length===0?<EmptyState emoji="🔍" title="No clubs found" desc={`No clubs match "${search}".`} action="Clear filters" onAction={()=>{setSearch("");setCat("All");setLevel("all");}}/>:(
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map(c=>{
            const clubEvents=events.filter(e=>e.club===c.name&&e.status==="published");
            return (
              <Card key={c.id} className="hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center text-2xl flex-shrink-0">{c.emoji}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap"><p className="font-semibold text-slate-800 dark:text-slate-200">{c.name}</p><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.level==="university"?"bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300":"bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400"}`}>{c.level}</span></div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-snug">{c.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mb-3"><span className="flex items-center gap-1"><Users size={11}/>{c.members} members</span><span className="flex items-center gap-1"><Calendar size={11}/>{c.events} events</span></div>
                {clubEvents.length>0&&(
                  <div className="mb-3 border-t border-slate-50 dark:border-slate-700 pt-3">
                    <p className="text-xs text-slate-400 font-medium mb-1.5">Upcoming events</p>
                    {clubEvents.map(ev=>(<button key={ev.id} onClick={()=>setSelectedEvent(ev)} className="w-full flex items-center gap-2 py-1.5 text-left hover:bg-violet-50 dark:hover:bg-violet-900/20 rounded-lg px-2 transition group"><span className="text-base">{ev.emoji}</span><div className="flex-1 min-w-0"><p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{ev.title}</p><p className="text-xs text-slate-400">{ev.date}{ev.price>0?` · ₹${ev.price}`:""}</p></div><ArrowRight size={12} className="text-slate-300 group-hover:text-violet-500 flex-shrink-0"/></button>))}
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 px-2.5 py-0.5 rounded-full font-medium">{c.category}</span>
                  <button onClick={()=>toggleFollow(c.id,c.name)} className={`flex items-center gap-1.5 text-sm px-4 py-1.5 rounded-lg transition font-medium active:scale-95 ${c.following?"bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700 hover:bg-rose-50 hover:text-rose-500 hover:border-rose-200":"bg-violet-600 text-white hover:bg-violet-700"}`}>
                    <Heart size={13} fill={c.following?"currentColor":"none"}/>{c.following?"Following":"Follow"}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StudentApplications() {
  const [ticketApp, setTicketApp] = useState(null);
  const [certApp, setCertApp] = useState(null);
  const { apps, loading: appsLoading } = useMyApps();
  const [loading, setLoading] = useState(true);
  useEffect(()=>{const t=setTimeout(()=>setLoading(false),600);return()=>clearTimeout(t);},[]);
  if (loading||appsLoading) return <SkeletonPage/>;
  return (
    <div className="space-y-5">
      {ticketApp&&<QRTicketModal app={ticketApp} onClose={()=>setTicketApp(null)}/>}
      {certApp&&<CertificateModal app={certApp} onClose={()=>setCertApp(null)}/>}
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">My Applications</h2><p className="text-slate-400 text-sm">All your event registrations</p></div>
      {apps.length===0?<EmptyState emoji="📋" title="No applications yet" desc="Register for events to see them here."/>:(
        <div className="space-y-3">
          {apps.map(a=>(
            <Card key={a.id}>
              <div className="flex items-start gap-4">
                <div className="flex-1">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{a.event}</p>
                  <p className="text-sm text-slate-400">{a.club}</p>
                  <div className="flex gap-4 mt-1.5 text-xs text-slate-400"><span>Event: {a.date}</span><span>Registered: {a.applied}</span></div>
                  {a.attended&&<span className="inline-block mt-2 text-xs bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 px-2.5 py-0.5 rounded-full font-medium">✓ Attended</span>}
                </div>
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <StatusBadge status={a.status}/>
                  <button onClick={()=>setTicketApp(a)} className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 font-medium hover:underline"><QrCode size={11}/>Ticket</button>
                  {a.attended&&<button onClick={()=>setCertApp(a)} className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-medium hover:underline"><Award size={11}/>Certificate</button>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationsPage({ notifs, markRead, markAll }) {
  const typeColors = { success:"bg-emerald-100 dark:bg-emerald-900/30", event:"bg-violet-100 dark:bg-violet-900/30", reminder:"bg-amber-100 dark:bg-amber-900/30", announcement:"bg-blue-100 dark:bg-blue-900/30", warning:"bg-rose-100 dark:bg-rose-900/30" };
  const unread = notifs.filter(n=>!n.read).length;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Notifications</h2><p className="text-slate-400 text-sm">{unread>0?`${unread} unread`:"You're all caught up"}</p></div>
        {unread>0&&<button onClick={markAll} className="text-sm text-violet-600 dark:text-violet-400 font-medium hover:underline">Mark all as read</button>}
      </div>
      {notifs.length===0?<EmptyState emoji="🔔" title="No notifications yet" desc="Updates about your events and clubs will appear here."/>:(
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
          {notifs.map(n=>(
            <button key={n.id} onClick={()=>!n.read&&markRead(n.id)} className={`w-full flex items-start gap-3 p-4 border-b border-slate-50 dark:border-slate-700 last:border-0 text-left transition hover:bg-slate-50 dark:hover:bg-slate-700/50 ${n.read?"opacity-60":""}`}>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${typeColors[n.type]||typeColors.event}`}>{n.emoji}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5"><p className={`text-sm text-slate-800 dark:text-slate-200 ${n.read?"font-medium":"font-semibold"}`}>{n.title}</p>{!n.read&&<div className="w-2 h-2 rounded-full bg-violet-600 flex-shrink-0 ml-2"/>}</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">{n.desc}</p>
                <p className="text-xs text-slate-400 mt-1">{n.time}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MessagesPage({ canEdit=false }) {
  const [active, setActive] = useState(0);
  const [msgs, setMsgs] = useState(MESSAGES_DATA);
  const [editing, setEditing] = useState(false);
  const [reply, setReply] = useState("");
  const { add } = useToast();
  const sendReply = () => { if(!reply.trim())return; add("Message sent!"); setReply(""); };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">Messages</h2>
        {canEdit&&<button onClick={()=>setEditing(e=>!e)} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>}
      </div>
      {msgs.length===0?<EmptyState emoji="💬" title="No messages yet" desc="Messages from clubs will appear here."/>:(
        <div className="grid md:grid-cols-3 gap-4" style={{minHeight:"360px"}}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
            {msgs.map((m,i)=>(
              <div key={m.id} className="relative">
                <button onClick={()=>setActive(i)} className={`w-full text-left p-4 border-b border-slate-50 dark:border-slate-700 transition ${active===i?"bg-violet-50 dark:bg-violet-900/20":"hover:bg-slate-50 dark:hover:bg-slate-700/50"}`}>
                  <div className="flex items-center justify-between mb-1"><div className="flex items-center gap-2"><span>{m.avatar}</span><p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{m.from}</p>{m.unread&&<div className="w-2 h-2 rounded-full bg-violet-600"/>}</div><span className="text-xs text-slate-400">{m.time}</span></div>
                  <p className="text-xs text-slate-400 truncate pl-6">{m.message}</p>
                </button>
                {editing&&<button onClick={()=>setMsgs(l=>l.filter(x=>x.id!==m.id))} className="absolute top-3 right-3 p-1 rounded bg-rose-50 dark:bg-rose-900/30 text-rose-400 hover:bg-rose-100"><Trash2 size={12}/></button>}
              </div>
            ))}
          </div>
          <div className="col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-4 flex flex-col">
            {msgs[active]?(
              <>
                <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-700"><span className="text-xl">{msgs[active].avatar}</span><p className="font-semibold text-slate-800 dark:text-slate-200">{msgs[active].from}</p></div>
                <div className="flex-1 flex items-end pb-4"><div className="bg-violet-50 dark:bg-violet-900/20 rounded-2xl rounded-tl-sm p-3 text-sm text-slate-700 dark:text-slate-300 max-w-xs">{msgs[active].message}</div></div>
                <div className="flex gap-2"><input value={reply} onChange={e=>setReply(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendReply()} placeholder="Type a reply…" className="flex-1 border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200"/><button onClick={sendReply} className="bg-violet-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-violet-700 transition">Send</button></div>
              </>
            ):<div className="flex-1 flex items-center justify-center text-slate-400 text-sm">Select a conversation</div>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CLUB PAGES ───────────────────────────────────────────────────────────────

function ClubDashboard({ setPage }) {
  const { events, setEvents, removeEvent, addEventRecord } = useEvents();
  const { followers, removeFollower, loading: followersLoading } = useFollowers();
  const { team: coreTeam } = useTeam();
  const { regs } = useClubRegistrations();
  const { club } = useMyClub();
  const [editEvents, setEditEvents] = useState(false);
  const [editFollowers, setEditFollowers] = useState(false);
  const [loading, setLoading] = useState(true);
  const { add } = useToast();
  useEffect(()=>{const t=setTimeout(()=>setLoading(false),800);return()=>clearTimeout(t);},[]);
  if (loading||followersLoading) return <SkeletonPage/>;
  const totalMembers = coreTeam.length+followers.length;
  return (
    <div className="space-y-5">
      <div className="rounded-2xl p-6 text-white" style={{background:"linear-gradient(135deg,#1e1b4b 0%,#4c1d95 100%)"}}>
        <p className="text-violet-300 text-sm font-medium mb-1">Club Admin</p>
        <h2 className="text-2xl font-bold mb-1">{club?.name||"Your Club"}</h2>
        <p className="text-indigo-200 text-sm">{events.length} events · {totalMembers} registered members</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Total Events" value={String(events.length)} sub="All time" gradient="bg-gradient-to-br from-violet-500 to-indigo-700" onClick={()=>setPage("events")}/>
        <StatCard label="Registrations" value={String(regs.length)} sub="All time" gradient="bg-gradient-to-br from-amber-400 to-orange-500" onClick={()=>setPage("applications")}/>
        <StatCard label="Registered Members" value={String(totalMembers)} sub={`${coreTeam.length} core · ${followers.length} followers`} gradient="bg-gradient-to-br from-emerald-400 to-teal-600" onClick={()=>setPage("profile")}/>
        <StatCard label="Core Team" value={String(coreTeam.length)} gradient="bg-gradient-to-br from-rose-400 to-pink-600" onClick={()=>setPage("profile")}/>
      </div>
      <Card>
        <SectionHeader title="All Events" action={!editEvents?"Manage":undefined} onAction={()=>setPage("events")} editing={editEvents} onToggleEdit={()=>setEditEvents(e=>!e)}/>
        {events.slice(0,4).map(e=>(
          <div key={e.id} className="flex items-center gap-3 py-2.5 border-b border-slate-50 dark:border-slate-700 last:border-0">
            <span className="text-xl">{e.emoji}</span>
            <div className="flex-1 min-w-0"><p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{e.title}</p><p className="text-xs text-slate-400">{e.date} · {e.registered} registered</p></div>
            <StatusBadge status={e.status}/>
            {editEvents&&<button onClick={()=>{removeEvent(e.id).then(ok=>{if(ok)add(`"${e.title}" deleted`,"info");});}} className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 transition flex-shrink-0"><Trash2 size={13}/></button>}
          </div>
        ))}
      </Card>
      <Card>
        <SectionHeader title="Members Following" sub={`${followers.length} students follow your club`} editing={editFollowers} onToggleEdit={()=>setEditFollowers(e=>!e)}/>
        {followers.length===0?<EmptyState emoji="👥" title="No followers yet" desc="Share your club profile to attract members."/>:(
          followers.map(f=>(
            <div key={f.id} className="flex items-center gap-3 py-2 border-b border-slate-50 dark:border-slate-700 last:border-0">
              <AvatarCircle name={f.name}/><div className="flex-1 min-w-0"><p className="text-sm font-medium text-slate-800 dark:text-slate-200">{f.name}</p><p className="text-xs text-slate-400">{f.enroll}</p></div>
              {editFollowers&&<button onClick={()=>{removeFollower(f.id).then(ok=>{if(ok)add(`Removed ${f.name}`,"info");});}} className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 transition flex-shrink-0"><Trash2 size={13}/></button>}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

function ClubAllEvents() {
  const { events, setEvents, removeEvent, addEventRecord } = useEvents();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [fields, setFields] = useState({title:"",date:"",venue:"",spots:"",category:"",price:"0",status:"published"});
  const { regs: allRegs, toggleAttendance } = useClubRegistrations();
  const [posterFile, setPosterFile] = useState(null);
  const [showScanner, setShowScanner] = useState(false);
  const { add } = useToast();
  const addEvent = async () => {
    const evTitle = sanitizeText(fields.title,100);
    if (!evTitle){add("Event name required","error");return;}
    let poster_url = null;
    if (posterFile&&supabaseEnabled) {
      try { poster_url = await uploadPoster(posterFile); }
      catch (err) { add(/under|Unsupported/.test(err?.message||"")?err.message:"Couldn't upload poster","error"); return; }
    }
    const created = await addEventRecord({poster_url,title:evTitle,date:sanitizeText(fields.date,40)||"TBD",time:"TBD",venue:sanitizeText(fields.venue,120)||"TBD",category:sanitizeText(fields.category,40)||"General",spots:parseInt(fields.spots)||100,emoji:"📌",desc:"",price:parseInt(fields.price)||0,status:fields.status});
    if (!created) return;
    setPosterFile(null);
    setFields({title:"",date:"",venue:"",spots:"",category:"",price:"0",status:"published"});
    setShowForm(false); add(created.status==="pending"?`"${evTitle}" sent to faculty for approval`:`"${evTitle}" created! 🎉`);
  };
  return (
    <div className="space-y-5">
      {showScanner&&<TicketScanner onClose={()=>setShowScanner(false)}/>}
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">All Events</h2><p className="text-slate-400 text-sm">{events.length} events total</p></div>
        <div className="flex items-center gap-2">
          <button onClick={()=>setEditing(e=>!e)} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
          <div className="flex gap-2">{supabaseEnabled&&<button onClick={()=>setShowScanner(true)} className="flex items-center gap-2 border border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 px-3 py-2 rounded-xl text-sm hover:bg-violet-50 dark:hover:bg-violet-900/20 active:scale-95 transition font-medium"><ScanLine size={15}/>Scan Tickets</button>}<button onClick={()=>setShowForm(v=>!v)} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium"><Plus size={15}/>New Event</button></div>
        </div>
      </div>
      {showForm&&(
        <Card className="border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20">
          <div className="flex justify-between items-center mb-4"><h3 className="font-semibold text-slate-800 dark:text-slate-200">Create Event</h3><button onClick={()=>setShowForm(false)} className="text-slate-400 p-1"><X size={16}/></button></div>
          <div className="grid md:grid-cols-2 gap-3 mb-3">
            {[["Event Name","title","text"],["Date","date","text"],["Venue","venue","text"],["Max Participants","spots","number"],["Category","category","text"],["Price (₹, 0 = free)","price","number"]].map(([label,key,type])=>(
              <div key={key}><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">{label}</label><input type={type} value={fields[key]} onChange={e=>setFields(f=>({...f,[key]:e.target.value}))} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/></div>
            ))}
            <div className="md:col-span-2">
              <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Status</label>
              <div className="flex gap-2">{[["published","Published ✓"],["draft","Draft"],["scheduled","Scheduled"]].map(([val,label])=>(<button key={val} onClick={()=>setFields(f=>({...f,status:val}))} className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition ${fields.status===val?"bg-violet-600 text-white border-violet-600":"bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600"}`}>{label}</button>))}</div>
            </div>
            {supabaseEnabled&&(<div className="md:col-span-2">
              <label htmlFor="poster-input" className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Poster (optional · PNG, JPG or WebP, max 2 MB)</label>
              <input id="poster-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{ const f=e.target.files?.[0]||null; if (f&&f.size>2*1024*1024){add("Image must be under 2 MB","error");e.target.value="";setPosterFile(null);return;} setPosterFile(f); }} className="block w-full text-sm text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-violet-100 file:text-violet-700 file:font-medium hover:file:bg-violet-200"/>
              {posterFile&&<img src={URL.createObjectURL(posterFile)} alt="Poster preview" className="mt-2 h-28 rounded-lg object-cover"/>}
            </div>)}
          </div>
          <button onClick={addEvent} className="bg-violet-600 text-white px-5 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium">Create Event</button>
        </Card>
      )}
      {events.length===0?<EmptyState emoji="📅" title="No events yet" desc="Create your first event." action="Create Event" onAction={()=>setShowForm(true)}/>:(
        <div className="space-y-3">
          {events.map(e=>{
            const regs=allRegs.filter(r=>supabaseEnabled?r.eventId===e.id:r.event===e.title);
            const isExpanded=expandedId===e.id;
            return (
              <Card key={e.id}>
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center text-xl flex-shrink-0">{e.emoji}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{e.title}</p>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-400 mt-0.5">
                      <span>{e.date}</span><span>{e.registered}/{e.spots}</span>
                      <span className="text-violet-600 dark:text-violet-400 font-medium">{e.category}</span>
                      {e.price>0&&<span className="text-amber-600 dark:text-amber-400 flex items-center gap-0.5"><Tag size={9}/>₹{e.price}</span>}
                    </div>
                  </div>
                  <StatusBadge status={e.status}/>
                  {editing?(
                    <button onClick={()=>{removeEvent(e.id).then(ok=>{if(ok)add(`"${e.title}" deleted`,"info");});}} className="p-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 transition flex-shrink-0"><Trash2 size={15}/></button>
                  ):(
                    <button onClick={()=>setExpandedId(prev=>prev===e.id?null:e.id)} className="flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700 px-3 py-1.5 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/20 transition flex-shrink-0">
                      Manage {isExpanded?<ChevronUp size={13}/>:<ChevronDown size={13}/>}
                    </button>
                  )}
                </div>
                {isExpanded&&!editing&&(
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3 text-center"><p className="text-2xl font-bold text-slate-800 dark:text-slate-200">{e.registered}</p><p className="text-xs text-slate-400 mt-0.5">Registered</p></div>
                      <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3 text-center"><p className="text-2xl font-bold text-slate-800 dark:text-slate-200">{e.spots-e.registered}</p><p className="text-xs text-slate-400 mt-0.5">Spots Left</p></div>
                      <div className="bg-violet-50 dark:bg-violet-900/20 rounded-xl p-3 text-center"><p className="text-2xl font-bold text-violet-700 dark:text-violet-300">{Math.round((e.registered/e.spots)*100)}%</p><p className="text-xs text-violet-400 mt-0.5">Filled</p></div>
                    </div>
                    {regs.length>0&&(
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Attendance</p>
                          <button onClick={()=>{exportCSV(regs.map(r=>({student:r.student,enroll:r.enroll,status:r.status})),`${e.title}_registrations.csv`);add("CSV exported!","info");}} className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 font-medium hover:underline"><Download size={11}/>Export CSV</button>
                        </div>
                        {regs.map(r=>(
                          <div key={r.id} className="flex items-center gap-3 py-2 border-b border-slate-50 dark:border-slate-700 last:border-0">
                            <button onClick={()=>toggleAttendance(r.id)} aria-label={`Mark ${r.student} ${r.attended?"absent":"present"}`} className="flex-shrink-0 text-slate-400 hover:text-violet-600 transition">
                              {r.attended?<CheckSquare size={18} className="text-emerald-600"/>:<Square size={18}/>}
                            </button>
                            <AvatarCircle name={r.student}/>
                            <div className="flex-1"><p className="text-sm font-medium text-slate-800 dark:text-slate-200">{r.student}</p><p className="text-xs text-slate-400">{r.enroll}</p></div>
                            {r.attended&&<span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">✓ Present</span>}
                          </div>
                        ))}
                        {supabaseEnabled?<p className="mt-3 text-xs text-slate-400">Attendance saves automatically.</p>:<button onClick={()=>add("Attendance saved! ✓")} className="mt-3 text-sm bg-emerald-600 text-white px-4 py-1.5 rounded-lg hover:bg-emerald-700 transition">Save Attendance</button>}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div><label className="text-xs text-slate-400 mb-1 block font-medium">Title</label><input defaultValue={e.title} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/></div>
                      <div><label className="text-xs text-slate-400 mb-1 block font-medium">Date</label><input defaultValue={e.date} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/></div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={()=>{setExpandedId(null);add("Changes saved!");}} className="flex-1 bg-violet-600 text-white py-2 rounded-xl text-sm font-medium hover:bg-violet-700 transition">Save Changes</button>
                      <button onClick={()=>{removeEvent(e.id).then(ok=>{if(ok)add(`"${e.title}" deleted`,"info");});}} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-rose-500 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition"><Trash2 size={13}/>Delete</button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RegistrationsPage() {
  const { regs, loading: regsLoading, removeRegistration } = useClubRegistrations();
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState("all");
  const { add } = useToast();
  if (regsLoading) return <SkeletonPage/>;
  const filtered = regs.filter(r => filter==="all" || r.event===filter);
  const events = [...new Set(regs.map(r=>r.event))];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Applications</h2><p className="text-slate-400 text-sm">{regs.length} total registrations</p></div>
        <div className="flex items-center gap-2">
          <button onClick={()=>{exportCSV(regs,`registrations.csv`);add("CSV downloaded!","info");}} className="flex items-center gap-1.5 text-sm text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700 px-3 py-2 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-900/20 transition font-medium"><Download size={14}/>CSV</button>
          <button onClick={()=>setEditing(e=>!e)} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
        </div>
      </div>
      <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3">
        <CheckCircle size={16} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0"/>
        <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">Registrations are automatically approved.</p>
      </div>
      {events.length>1&&(
        <div className="flex gap-2 flex-wrap">
          <button onClick={()=>setFilter("all")} className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${filter==="all"?"bg-violet-600 text-white":"bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>All</button>
          {events.map(ev=>(<button key={ev} onClick={()=>setFilter(ev)} className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${filter===ev?"bg-violet-600 text-white":"bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>{ev}</button>))}
        </div>
      )}
      {filtered.length===0?<EmptyState emoji="📭" title="No registrations yet" desc="Students who register for your events will appear here."/>:(
        <div className="space-y-3">
          {filtered.map(r=>(
            <Card key={r.id} className="flex items-center gap-4">
              <AvatarCircle name={r.student}/>
              <div className="flex-1 min-w-0"><p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{r.student}</p><p className="text-xs text-slate-400">{r.enroll} · {r.event}</p><p className="text-xs text-slate-400 mt-0.5">Registered {r.applied}</p></div>
              <StatusBadge status="approved"/>
              {editing&&<button onClick={()=>{removeRegistration(r.id).then(ok=>{if(ok)add(`Removed ${r.student}`,"info");});}} className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 transition flex-shrink-0"><Trash2 size={14}/></button>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function AnnouncementsPage() {
  const { announcements, postAnnouncement, removeAnnouncement } = useAnnouncements();
  const { followers: followerCount } = useMyClub();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState({title:"",content:"",emoji:"📢"});
  const { add } = useToast();
  const post = async () => {
    const anTitle = sanitizeText(fields.title,120);
    if (!anTitle){add("Title required","error");return;}
    const ok = await postAnnouncement({title:anTitle,content:sanitizeText(fields.content,1000),emoji:fields.emoji});
    if (!ok) return;
    setFields({title:"",content:"",emoji:"📢"}); setShowForm(false); add("Announcement sent to all followers! 📢");
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Announcements</h2><p className="text-slate-400 text-sm">Send updates to your {followerCount} followers</p></div>
        <div className="flex items-center gap-2">
          <button onClick={()=>setEditing(e=>!e)} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
          <button onClick={()=>setShowForm(v=>!v)} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium"><Send size={14}/>New Announcement</button>
        </div>
      </div>
      {showForm&&(
        <Card className="border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20">
          <div className="flex justify-between mb-3"><h3 className="font-semibold text-slate-800 dark:text-slate-200">New Announcement</h3><button onClick={()=>setShowForm(false)} className="text-slate-400 p-1"><X size={16}/></button></div>
          <div className="space-y-3 mb-3">
            <div className="grid grid-cols-4 gap-2 mb-1">
              {["📢","🎉","⚡","🔔","📅","🏆","💡","❗"].map(e=>(<button key={e} onClick={()=>setFields(f=>({...f,emoji:e}))} className={`p-2 rounded-lg text-xl transition ${fields.emoji===e?"bg-violet-200 dark:bg-violet-800":"hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{e}</button>))}
            </div>
            <div><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Title</label><input value={fields.title} onChange={e=>setFields(f=>({...f,title:e.target.value}))} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/></div>
            <div><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Message</label><textarea rows={3} value={fields.content} onChange={e=>setFields(f=>({...f,content:e.target.value}))} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"/></div>
          </div>
          <button onClick={post} className="flex items-center gap-2 bg-violet-600 text-white px-5 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium"><Send size={14}/>Send to {followerCount} followers</button>
        </Card>
      )}
      {announcements.length===0?<EmptyState emoji="📢" title="No announcements yet" desc="Keep your followers updated." action="Post Announcement" onAction={()=>setShowForm(true)}/>:(
        <div className="space-y-3">
          {announcements.map(a=>(
            <Card key={a.id}>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center text-xl flex-shrink-0">{a.emoji}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{a.title}</p>
                    {editing&&<button onClick={()=>{removeAnnouncement(a.id).then(ok=>{if(ok)add("Announcement deleted","info");});}} className="p-1 rounded bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 flex-shrink-0"><Trash2 size={13}/></button>}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{a.content}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-slate-400">
                    <span>{a.date}</span>
                    <span className="flex items-center gap-1"><Users size={10}/>{a.reach} reached</span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ClubProfile() {
  const [editInfo, setEditInfo] = useState(false);
  const [info, setInfo] = useState(supabaseEnabled?{name:"",tagline:"",email:"",about:""}:{name:"Tech Society",tagline:"Building tomorrow, today",email:"techsociety@amity.edu",about:"Tech Society at Amity University is a student-run organization dedicated to fostering a passion for technology, innovation, and entrepreneurship."});
  const { team, addTeamMember, removeTeamMember } = useTeam();
  const [clubMeta, setClubMeta] = useState(supabaseEnabled ? null : { id: null, emoji: "💻", university: "Amity University · Est. 2018" });
  useEffect(()=>{
    if (!supabaseEnabled) return;
    fetchMyClubProfile().then(c=>{ if (c) { setClubMeta(c); setInfo({name:c.name,tagline:c.tagline,email:c.email,about:c.about}); } }).catch(()=>{});
  },[]);
  const saveInfo = async () => {
    const clean = { name:sanitizeText(info.name,80), tagline:sanitizeText(info.tagline,120), email:sanitizeText(info.email,120), about:sanitizeText(info.about,1000) };
    if (!clean.name){add("Club name is required","error");return false;}
    if (clean.email&&!isValidEmail(clean.email)){add("Enter a valid contact email","error");return false;}
    if (supabaseEnabled) {
      if (!clubMeta?.id){add("No club is linked to your account yet","error");return false;}
      try { await saveClubProfile(clubMeta.id, clean); } catch { add("Couldn't save profile","error"); return false; }
    }
    setInfo(clean); return true;
  };
  const [editTeam, setEditTeam] = useState(false);
  const [newMember, setNewMember] = useState({name:"",enroll:"",role:""});
  const { add } = useToast();
  const addMember = async () => { const mName = sanitizeText(newMember.name,80); if (!mName){add("Name required","error");return;} const ok = await addTeamMember({name:mName,enroll:sanitizeText(newMember.enroll,30),role:sanitizeText(newMember.role,50)}); if (!ok) return; setNewMember({name:"",enroll:"",role:""}); add(`${mName} added! 🎉`); };
  const inputCls = "w-full border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200";
  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Club Profile</h2><p className="text-slate-400 text-sm">Update your club's public information</p></div>
      <Card>
        <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-4"><div className="w-14 h-14 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center text-3xl">{clubMeta?.emoji||"🏆"}</div><div><p className="font-bold text-slate-800 dark:text-white text-lg">{info.name||"Your club"}</p><p className="text-slate-400 text-sm">{clubMeta?.university||"—"}</p></div></div>
          <button onClick={async ()=>{ if(!editInfo){setEditInfo(true);return;} if(await saveInfo()){setEditInfo(false);add("Profile saved!");} }} className={`p-2 rounded-lg transition ${editInfo?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-300 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editInfo?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
        </div>
        <div className="space-y-4">
          {[["Club Name","name"],["Tagline","tagline"],["Contact Email","email"]].map(([label,key])=>(<div key={key}><label className="text-xs text-slate-400 mb-1.5 block font-medium">{label}</label>{editInfo?<input value={info[key]} onChange={e=>setInfo(i=>({...i,[key]:e.target.value}))} className={inputCls}/>:<p className="text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl">{info[key]}</p>}</div>))}
          <div><label className="text-xs text-slate-400 mb-1.5 block font-medium">About</label>{editInfo?<textarea rows={3} value={info.about} onChange={e=>setInfo(i=>({...i,about:e.target.value}))} className={`${inputCls} resize-none`}/>:<p className="text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl leading-relaxed">{info.about}</p>}</div>
        </div>
      </Card>
      <Card>
        <SectionHeader title="Core Team" sub={`${team.length} members`} editing={editTeam} onToggleEdit={()=>setEditTeam(e=>!e)}/>
        {team.length===0?<EmptyState emoji="👥" title="No team members yet" desc="Add your core team."/>:team.map(m=>(
          <div key={m.id} className="flex items-center gap-3 py-2.5 border-b border-slate-50 dark:border-slate-700 last:border-0">
            <AvatarCircle name={m.name}/><div className="flex-1 min-w-0"><p className="text-sm font-medium text-slate-800 dark:text-slate-200">{m.name}</p><p className="text-xs text-slate-400">{m.enroll}</p></div>
            <span className="text-xs bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 rounded-full font-medium flex-shrink-0">{m.role}</span>
            {editTeam&&<button onClick={()=>{removeTeamMember(m.id).then(ok=>{if(ok)add(`Removed ${m.name}`,"info");});}} className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 transition flex-shrink-0"><Trash2 size={13}/></button>}
          </div>
        ))}
        {editTeam&&(<div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700"><p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-2">Add Member</p><div className="grid grid-cols-3 gap-2 mb-2">{[["Name","name"],["Enroll","enroll"],["Role","role"]].map(([ph,key])=>(<input key={key} placeholder={ph} value={newMember[key]} onChange={e=>setNewMember(m=>({...m,[key]:e.target.value}))} className="border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-violet-400"/>))}</div><button onClick={addMember} className="text-sm bg-violet-600 text-white px-4 py-1.5 rounded-lg hover:bg-violet-700 active:scale-95 transition">Add Member</button></div>)}
      </Card>
    </div>
  );
}

function TeamRecruitmentPage() {
  const { roles, addRoleRecord, removeRole } = useRoles();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState({title:"",open:"",desc:""});
  const { add } = useToast();
  const addRole = async () => { const rTitle = sanitizeText(fields.title,100); if (!rTitle){add("Title required","error");return;} const ok = await addRoleRecord({title:rTitle,open:parseInt(fields.open)||1,desc:sanitizeText(fields.desc,500)}); if (!ok) return; setFields({title:"",open:"",desc:""}); setShowForm(false); add(`"${rTitle}" posted! 🎉`); };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Team Recruitment</h2><p className="text-slate-400 text-sm">Manage open positions</p></div>
        <div className="flex items-center gap-2">
          <button onClick={()=>setEditing(e=>!e)} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
          <button onClick={()=>setShowForm(v=>!v)} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium"><Plus size={15}/>Post Role</button>
        </div>
      </div>
      {showForm&&(<Card className="border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20"><div className="flex justify-between mb-3"><h3 className="font-semibold text-slate-800 dark:text-slate-200">New Role</h3><button onClick={()=>setShowForm(false)} className="text-slate-400 p-1"><X size={16}/></button></div><div className="grid md:grid-cols-2 gap-3 mb-3"><div><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Role Title</label><input value={fields.title} onChange={e=>setFields(f=>({...f,title:e.target.value}))} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/></div><div><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Openings</label><input value={fields.open} onChange={e=>setFields(f=>({...f,open:e.target.value}))} type="number" className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/></div><div className="md:col-span-2"><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Responsibilities</label><textarea rows={2} value={fields.desc} onChange={e=>setFields(f=>({...f,desc:e.target.value}))} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"/></div></div><button onClick={addRole} className="bg-violet-600 text-white px-5 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium">Post Role</button></Card>)}
      {roles.length===0?<EmptyState emoji="💼" title="No open roles" desc="Post a role to start recruiting." action="Post Role" onAction={()=>setShowForm(true)}/>:(
        <div className="grid md:grid-cols-2 gap-4">
          {roles.map(r=>(<Card key={r.id}><div className="flex justify-between items-start mb-1"><div className="flex-1 pr-2"><p className="font-semibold text-slate-800 dark:text-slate-200">{r.title}</p><p className="text-xs text-slate-400 mt-0.5">{r.desc}</p></div>{editing&&<button onClick={()=>{removeRole(r.id).then(ok=>{if(ok)add(`"${r.title}" removed`,"info");});}} className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 transition flex-shrink-0"><Trash2 size={13}/></button>}</div><div className="flex items-center justify-between mt-3"><span className="text-xs text-violet-600 dark:text-violet-400 font-medium">{r.open} opening{r.open>1?"s":""}</span><span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 rounded-full font-semibold">{r.applied} applied</span></div><button onClick={()=>add("Applicants view coming soon!","info")} className="w-full text-center text-sm text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700 py-2 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/20 transition font-medium mt-3">View Applicants</button></Card>))}
        </div>
      )}
    </div>
  );
}

// ─── FACULTY PAGES ────────────────────────────────────────────────────────────

function FacultyDashboard({ setPage }) {
  const [pendingList, setPendingList] = useState(supabaseEnabled ? [] : PENDING_EVENTS_DATA);
  const [loading, setLoading] = useState(true);
  const { add } = useToast();
  const { profile: me } = useMyProfile();
  const { club } = useMyClub();
  const { events } = useEvents();
  const { regs } = useClubRegistrations();
  useEffect(()=>{
    if (!supabaseEnabled) { const t=setTimeout(()=>setLoading(false),700); return()=>clearTimeout(t); }
    let alive = true;
    fetchPendingEvents().then(r=>{ if (alive) setPendingList(r); }).catch(()=>add("Couldn't load pending events","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  if (loading) return <SkeletonPage/>;
  const resolve = async (id, approved) => {
    const p = pendingList.find(x=>x.id===id); if (!p) return;
    if (supabaseEnabled) {
      try { await setEventStatus(id, approved?"published":"rejected"); logAudit(approved?"Approved":"Rejected", p.title, p.club); }
      catch { add("Couldn't update event","error"); return; }
    }
    setPendingList(l=>l.filter(x=>x.id!==id)); add(approved?"Event approved ✓":"Event rejected","info");
  };
  return (
    <div className="space-y-5">
      <div className="rounded-2xl p-6 text-white" style={{background:"linear-gradient(135deg,#1e1b4b 0%,#4c1d95 100%)"}}>
        <p className="text-violet-300 text-sm font-medium mb-1">Faculty Coordinator</p>
        <h2 className="text-2xl font-bold mb-1">{me.name||"Faculty"}</h2>
        <p className="text-indigo-200 text-sm">{pendingList.length} event{pendingList.length!==1?"s":""} pending{club?` · ${club.name}`:""}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="All Events" value={String(events.length)} sub="All time" gradient="bg-gradient-to-br from-violet-500 to-indigo-700" onClick={()=>setPage("eventmgmt")}/>
        <StatCard label="Pending Approvals" value={String(pendingList.length)} sub="Tap to review" gradient="bg-gradient-to-br from-amber-400 to-orange-500" onClick={()=>setPage("eventmgmt")}/>
        <StatCard label="Registrations" value={String(regs.length)} sub="Across events" gradient="bg-gradient-to-br from-emerald-400 to-teal-600" onClick={()=>setPage("applications")}/>
        <StatCard label="Audit Trail" value="View" sub="Decision history" gradient="bg-gradient-to-br from-rose-400 to-pink-600" onClick={()=>setPage("audit")}/>
      </div>
      <Card>
        <SectionHeader title="Pending Approvals" action="See all" onAction={()=>setPage("eventmgmt")}/>
        {pendingList.length===0?<EmptyState emoji="✅" title="All caught up!" desc="No events pending approval."/>:pendingList.map(p=>(
          <div key={p.id} className="flex items-center gap-4 py-3 border-b border-slate-50 dark:border-slate-700 last:border-0">
            <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{p.title}</p><p className="text-xs text-slate-400">{p.club} · {p.date}</p></div>
            <span className="text-xs bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 px-2 py-0.5 rounded-full font-medium flex-shrink-0">{p.category}</span>
            <div className="flex gap-2 flex-shrink-0">
              <button onClick={()=>resolve(p.id,true)} aria-label={`Approve ${p.title}`} className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 hover:bg-emerald-100 transition"><CheckCircle size={14}/></button>
              <button onClick={()=>resolve(p.id,false)} aria-label={`Reject ${p.title}`} className="p-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-500 hover:bg-rose-100 transition"><X size={14}/></button>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

function EventManagementPage() {
  const { profile: viewer } = useMyProfile();
  const { events, setEvents, removeEvent, addEventRecord } = useEvents();
  const [tab, setTab] = useState("all");
  const [editing, setEditing] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const { add } = useToast();
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">All Events</h2><p className="text-slate-400 text-sm">Review and manage club events</p></div>
        <div className="flex items-center gap-2">
          <button onClick={()=>{exportCSV(events.map(e=>({title:e.title,club:e.club,date:e.date,category:e.category,registered:e.registered,spots:e.spots,status:e.status})),"all_events.csv");add("CSV downloaded!","info");}} className="flex items-center gap-1.5 text-sm text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700 px-3 py-2 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-900/20 transition font-medium"><Download size={14}/>CSV</button>
          <button onClick={()=>setEditing(e=>!e)} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
        </div>
      </div>
      <div className="flex gap-2">{[["all","All"],["published","Published"],["draft","Drafts"],["scheduled","Scheduled"]].map(([val,label])=>(<button key={val} onClick={()=>setTab(val)} className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${tab===val?"bg-violet-600 text-white":"bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>{label}</button>))}</div>
      {events.filter(e=>tab==="all"||e.status===tab).length===0?<EmptyState emoji="📅" title="No events" desc="Events will appear here."/>:(
        <div className="space-y-3">
          {events.filter(e=>tab==="all"||e.status===tab).map(e=>{
            const isExpanded=expandedId===e.id;
            return (
              <Card key={e.id}>
                <div className="flex items-center gap-4">
                  <div className="text-2xl flex-shrink-0">{e.emoji}</div>
                  <div className="flex-1 min-w-0"><p className="font-semibold text-slate-800 dark:text-slate-200">{e.title}</p><p className="text-xs text-slate-400 mt-0.5">{e.club} · {e.date} · {e.registered}/{e.spots}</p></div>
                  <div className="flex items-center gap-2 flex-shrink-0"><StatusBadge status={e.status}/>{e.price>0&&<span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">₹{e.price}</span>}</div>
                  {editing?(
                    <button onClick={()=>{removeEvent(e.id).then(ok=>{if(ok)add(`"${e.title}" removed`,"info");});}} className="p-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-100 transition flex-shrink-0"><Trash2 size={15}/></button>
                  ):(
                    <button onClick={()=>setExpandedId(prev=>prev===e.id?null:e.id)} className="flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700 px-3 py-1.5 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/20 transition flex-shrink-0">
                      Review {isExpanded?<ChevronUp size={13}/>:<ChevronDown size={13}/>}
                    </button>
                  )}
                </div>
                {isExpanded&&!editing&&(
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      {[["Date",e.date],["Time",e.time||"TBD"],["Registrations",`${e.registered}/${e.spots}`],["Fill Rate",`${Math.round((e.registered/e.spots)*100)}%`]].map(([label,val])=>(<div key={label} className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400 mb-0.5">{label}</p><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{val}</p></div>))}
                      {e.venue&&(<div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3 col-span-2"><p className="text-xs text-slate-400 mb-0.5">Venue</p><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{e.venue}</p><a href={getMapsUrl(e.venue, viewer.university)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:underline"><ExternalLink size={11}/>Maps</a></div></div>)}
                    </div>
                    {e.desc&&<div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400 mb-1">Description</p><p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{e.desc}</p></div>}
                    <div className="flex gap-2">
                      <button onClick={()=>{setExpandedId(null);add("Event approved ✓");}} className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-700 active:scale-95 transition">✓ Approve Event</button>
                      <button onClick={()=>{setExpandedId(null);add("Event rejected","info");}} className="flex-1 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 py-2.5 rounded-xl text-sm font-semibold hover:bg-rose-100 active:scale-95 transition">✕ Reject Event</button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AuditTrailPage() {
  const { add } = useToast();
  const [entries, setEntries] = useState(supabaseEnabled ? [] : AUDIT_LOG);
  const [loading, setLoading] = useState(supabaseEnabled);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchApprovalAudit().then(r=>{ if (alive) setEntries(r); }).catch(()=>add("Couldn't load audit trail","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  if (loading) return <SkeletonPage/>;
  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Audit Trail</h2><p className="text-slate-400 text-sm">Complete log of all approval actions</p></div>
      <div className="space-y-3">
        {entries.length===0&&<EmptyState emoji="📜" title="No approvals yet" desc="Approved and rejected events will appear here."/>}
        {entries.map(entry=>(
          <Card key={entry.id} className="flex items-center gap-4">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${entry.color==="emerald"?"bg-emerald-100 dark:bg-emerald-900/30":"bg-rose-100 dark:bg-rose-900/30"}`}>
              {entry.color==="emerald"?<CheckCircle size={16} className="text-emerald-600 dark:text-emerald-400"/>:<X size={16} className="text-rose-500 dark:text-rose-400"/>}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${entry.color==="emerald"?"bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400":"bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400"}`}>{entry.action}</span>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{entry.event}</p>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{entry.club}</p>
              <p className="text-xs text-slate-400 mt-0.5">{entry.by} · {entry.time}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function FacultyProfile() {
  const [editing, setEditing] = useState(false);
  const [info, setInfo] = useState(supabaseEnabled?{name:"",tagline:"",about:"",email:""}:{name:"Tech Society",tagline:"Building tomorrow, today",about:"Tech Society at Amity University is dedicated to fostering innovation and entrepreneurship.",email:"techsociety@amity.edu"});
  const { add } = useToast();
  const { profile: me } = useMyProfile();
  const [clubOptions, setClubOptions] = useState([]);
  const [clubId, setClubId] = useState("");
  const [clubEmoji, setClubEmoji] = useState("💻");
  useEffect(()=>{
    if (!supabaseEnabled) return;
    fetchAdminClubs().then(r=>{ setClubOptions(r); if (r[0]) setClubId(r[0].id); }).catch(()=>add("Couldn't load clubs","error"));
  },[]);
  useEffect(()=>{
    if (!supabaseEnabled||!clubId) return;
    setEditing(false);
    fetchClubProfileById(clubId).then(c=>{ if (c) { setInfo({name:c.name,tagline:c.tagline,about:c.about,email:c.email}); setClubEmoji(c.emoji); } }).catch(()=>{});
  },[clubId]);
  const saveDescription = async () => {
    const clean = { name:sanitizeText(info.name,80), tagline:sanitizeText(info.tagline,120), email:sanitizeText(info.email,120), about:sanitizeText(info.about,1000) };
    if (!clean.name){add("Club name is required","error");return false;}
    if (clean.email&&!isValidEmail(clean.email)){add("Enter a valid email","error");return false;}
    if (supabaseEnabled) {
      if (!clubId){add("Select a club first","error");return false;}
      try { await saveClubProfile(clubId, clean); } catch { add("Couldn't save description","error"); return false; }
    }
    setInfo(clean); return true;
  };
  const inputCls = "w-full border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200";
  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Update Description</h2><p className="text-slate-400 text-sm">Edit the club profile you coordinate</p></div>
      {supabaseEnabled&&(<div><label htmlFor="fac-club" className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Club</label><select id="fac-club" value={clubId} onChange={e=>setClubId(e.target.value)} className={inputCls}>{clubOptions.length===0&&<option value="">No clubs yet</option>}{clubOptions.map(c=>(<option key={c.id} value={c.id}>{c.name}</option>))}</select></div>)}
      <Card>
        <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-4"><div className="w-14 h-14 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center text-3xl">{supabaseEnabled?clubEmoji:"💻"}</div><div><p className="font-bold text-slate-800 dark:text-white text-lg">{info.name||"Select a club"}</p><p className="text-slate-400 text-sm">{supabaseEnabled?`Edited by ${me.name||"you"}`:"Coordinated by Dr. Priya Kapoor"}</p></div></div>
          <button onClick={async ()=>{ if(!editing){setEditing(true);return;} if(await saveDescription()){setEditing(false);add("Description saved!");} }} className={`p-2 rounded-lg transition ${editing?"bg-violet-100 dark:bg-violet-900/30 text-violet-600":"text-slate-300 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{editing?<CheckCircle size={16}/>:<Pencil size={16}/>}</button>
        </div>
        <div className="space-y-4">
          {[["Club Name","name"],["Tagline","tagline"],["Email","email"]].map(([label,key])=>(<div key={key}><label className="text-xs text-slate-400 mb-1.5 block font-medium">{label}</label>{editing?<input value={info[key]} onChange={e=>setInfo(i=>({...i,[key]:e.target.value}))} className={inputCls}/>:<p className="text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl">{info[key]}</p>}</div>))}
          <div><label className="text-xs text-slate-400 mb-1.5 block font-medium">About</label>{editing?<textarea rows={4} value={info.about} onChange={e=>setInfo(i=>({...i,about:e.target.value}))} className={`${inputCls} resize-none`}/>:<p className="text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl leading-relaxed">{info.about}</p>}</div>
        </div>
      </Card>
    </div>
  );
}

// ─── TECH ADMIN ───────────────────────────────────────────────────────────────

function TechAdminDashboard({ setPage }) {
  const { unis } = useUniversities();
  const [loading, setLoading] = useState(true);
  useEffect(()=>{const t=setTimeout(()=>setLoading(false),900);return()=>clearTimeout(t);},[]);
  if (loading) return <SkeletonPage/>;
  const totalStudents=unis.reduce((s,u)=>s+u.students,0);
  const totalClubs=unis.reduce((s,u)=>s+u.clubs,0);
  const totalEvents=unis.reduce((s,u)=>s+u.events,0);
  return (
    <div className="space-y-5">
      <div className="rounded-2xl p-6 text-white" style={{background:"linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%)"}}>
        <div className="flex items-center gap-2 mb-3"><Shield size={16} className="text-violet-400"/><p className="text-violet-300 text-sm font-medium">Tech Admin · Platform Level</p></div>
        <h2 className="text-2xl font-bold mb-1">ClubSphere Admin</h2>
        <p className="text-indigo-200 text-sm">{unis.filter(u=>u.active).length} universities live · {totalStudents.toLocaleString()} total users</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Universities" value={String(unis.length)} sub={`${unis.filter(u=>u.active).length} active`} gradient="bg-gradient-to-br from-violet-500 to-indigo-700" onClick={()=>setPage("universities")}/>
        <StatCard label="Total Users" value={totalStudents.toLocaleString()} sub="All universities" gradient="bg-gradient-to-br from-amber-400 to-orange-500" onClick={()=>setPage("users")}/>
        <StatCard label="Total Clubs" value={String(totalClubs)} sub="Across platform" gradient="bg-gradient-to-br from-emerald-400 to-teal-600" onClick={()=>setPage("clubs")}/>
        <StatCard label="Events / Month" value={String(totalEvents)} gradient="bg-gradient-to-br from-rose-400 to-pink-600" onClick={()=>setPage("analytics")}/>
      </div>
      <Card>
        <SectionHeader title="Universities" action="Manage" onAction={()=>setPage("universities")}/>
        {unis.map(u=>(<div key={u.id} className="flex items-center gap-3 py-3 border-b border-slate-50 dark:border-slate-700 last:border-0"><span className="text-xl">{u.logo}</span><div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{u.name}</p><p className="text-xs text-slate-400">{u.campus} · {u.clubs} clubs</p></div><StatusBadge status={u.active?"active":"inactive"}/></div>))}
      </Card>
    </div>
  );
}

function TechAdminUniversities() {
  const { unis, addUniversity, toggleUni } = useUniversities();
  const [showForm, setShowForm] = useState(false);
  const [fields, setFields] = useState({name:"",campus:"",logo:""});
  const { add } = useToast();
  const toggle = async (id) => { const u=unis.find(x=>x.id===id); if (!u) return; if (await toggleUni(id)) add(u.active?`${u.name} disabled`:`${u.name} enabled`); };
  const addUni = async () => { const uName = sanitizeText(fields.name,100); if (!uName){add("Name required","error");return;} const ok = await addUniversity({name:uName,campus:sanitizeText(fields.campus,100),logo:sanitizeText(fields.logo,8)}); if (!ok) return; setFields({name:"",campus:"",logo:""}); setShowForm(false); add(`${uName} added! 🎉`); };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Universities</h2><p className="text-slate-400 text-sm">Manage universities on the platform</p></div><button onClick={()=>setShowForm(v=>!v)} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium"><Plus size={15}/>Add University</button></div>
      {showForm&&(<Card className="border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20"><div className="flex justify-between mb-3"><h3 className="font-semibold text-slate-800 dark:text-slate-200">Add University</h3><button onClick={()=>setShowForm(false)} className="text-slate-400 p-1"><X size={16}/></button></div><div className="grid md:grid-cols-3 gap-3 mb-3">{[["University Name","name"],["Campus / Location","campus"],["Logo Emoji","logo"]].map(([label,key])=>(<div key={key}><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">{label}</label><input value={fields[key]} onChange={e=>setFields(f=>({...f,[key]:e.target.value}))} className="w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/></div>))}</div><button onClick={addUni} className="bg-violet-600 text-white px-5 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium">Add University</button></Card>)}
      <div className="space-y-3">{unis.map(u=>(<Card key={u.id}><div className="flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-700 flex items-center justify-center text-2xl flex-shrink-0">{u.logo}</div><div className="flex-1 min-w-0"><p className="font-semibold text-slate-800 dark:text-slate-200">{u.name}</p><p className="text-xs text-slate-400 mt-0.5">{u.campus}</p><div className="flex gap-4 text-xs text-slate-400 mt-1"><span>{u.clubs} clubs</span><span>{u.students.toLocaleString()} students</span></div></div><div className="flex items-center gap-2 flex-shrink-0"><StatusBadge status={u.active?"active":"inactive"}/><button onClick={()=>toggle(u.id)} className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition active:scale-95 ${u.active?"text-rose-500 border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-900/20":"text-emerald-600 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"}`}>{u.active?"Disable":"Enable"}</button></div></div></Card>))}</div>
    </div>
  );
}

function TechAdminUsers() {
  const { users, loading, me, toggleUserStatus, changeUserRole } = useUsers();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const { add } = useToast();
  const toggleStatus = async (id) => { const u=users.find(x=>x.id===id); const next = await toggleUserStatus(id); if (next) add(next==="suspended"?`${u.name} suspended`:`${u.name} restored`,"info"); };
  const filtered = users.filter(u=>(roleFilter==="all"||u.role===roleFilter)&&(u.name.toLowerCase().includes(search.toLowerCase())||u.email.toLowerCase().includes(search.toLowerCase())));
  const roleBadge = {student:"bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300",faculty:"bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300",club:"bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300",techAdmin:"bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300"};
  if (loading) return <SkeletonPage/>;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><div><h2 className="text-xl font-bold text-slate-800 dark:text-white">User Management</h2><p className="text-slate-400 text-sm">{users.length} users on the platform</p></div><button onClick={()=>{exportCSV(users,"users.csv");add("Users CSV exported!","info");}} className="flex items-center gap-1.5 text-sm text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700 px-3 py-2 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-900/20 transition font-medium"><Download size={14}/>CSV</button></div>
      <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name or email…" className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"/></div>
      <div className="flex gap-2 flex-wrap">{[["all","All"],["student","Students"],["faculty","Faculty"],["club","Clubs"],["techAdmin","Admins"]].map(([val,label])=>(<button key={val} onClick={()=>setRoleFilter(val)} className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${roleFilter===val?"bg-violet-600 text-white":"bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>{label}</button>))}</div>
      {filtered.length===0?<EmptyState emoji="🔍" title="No users found" desc={`No users match "${search}".`} action="Clear" onAction={()=>{setSearch("");setRoleFilter("all");}}/>:(
        <div className="space-y-3">{filtered.map(u=>(<Card key={u.id} className="flex items-center gap-4 flex-wrap"><AvatarCircle name={u.name}/><div className="flex-1 min-w-0"><div className="flex items-center gap-2 flex-wrap"><p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{u.name}</p><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${roleBadge[u.role]||"bg-slate-100 text-slate-600"}`}>{u.role}</span></div><p className="text-xs text-slate-400">{u.email}</p><p className="text-xs text-slate-400">{u.university} · Joined {u.joined}</p></div><div className="flex items-center gap-2 flex-shrink-0"><select aria-label={`Role for ${u.name}`} value={u.role} disabled={u.id===me} onChange={e=>changeUserRole(u.id,e.target.value).then(ok=>{if(ok)add(`${u.name} is now ${e.target.value}`,"info");})} className="text-xs border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-50">{[["student","Student"],["club","Club Admin"],["faculty","Faculty"],["techAdmin","Tech Admin"]].map(([v,l])=>(<option key={v} value={v}>{l}</option>))}</select><StatusBadge status={u.status}/><button onClick={()=>toggleStatus(u.id)} disabled={u.id===me} className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition active:scale-95 disabled:opacity-40 ${u.status==="active"?"text-rose-500 border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-900/20":"text-emerald-600 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"}`}>{u.status==="active"?"Suspend":"Restore"}</button></div></Card>))}</div>
      )}
    </div>
  );
}

function TechAdminClubs() {
  const { add } = useToast();
  const [clubs, setClubs] = useState([]);
  const [users, setUsers] = useState([]);
  const [unis, setUnis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [fields, setFields] = useState({name:"",category:"",emoji:"",level:"university",university_id:""});
  const load = useCallback(async ()=>{
    try { const [c,u,un] = await Promise.all([fetchAdminClubs(),fetchUsers(),fetchUniversities()]); setClubs(c); setUsers(u); setUnis(un); }
    catch { add("Couldn't load clubs","error"); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{ load(); },[load]);
  const candidates = users.filter(u=>u.role!=="techAdmin"&&u.status==="active");
  const facultyCandidates = users.filter(u=>(u.role==="faculty"||u.role==="student")&&u.status==="active");
  const createClub = async () => {
    const name = sanitizeText(fields.name,80);
    if (!name){add("Club name required","error");return;}
    try { await createClubDb({name,category:sanitizeText(fields.category,40),emoji:sanitizeText(fields.emoji,8),level:fields.level,university_id:fields.university_id}); }
    catch { add("Couldn't create club","error"); return; }
    logAudit("Created club", name);
    setFields({name:"",category:"",emoji:"",level:"university",university_id:""}); setShowForm(false); add(`${name} created! 🎉`); load();
  };
  const assign = async (club, userId) => {
    if (!userId) return;
    const u = users.find(x=>x.id===userId);
    if (!window.confirm(`Make ${u?.name} the admin of ${club.name}?`)) return;
    try { await assignClubAdmin(club.id, userId); }
    catch (e) { add(e?.message?.startsWith("Already")?e.message:"Couldn't assign admin","error"); return; }
    logAudit(`Assigned club admin (${club.name})`, u?.email||"");
    add(`${u?.name} is now admin of ${club.name}`); load();
  };
  const assignFac = async (club, value) => {
    if (!value) return;
    const userId = value==="__none__" ? null : value;
    const u = users.find(x=>x.id===userId);
    if (!window.confirm(userId ? `Make ${u?.name} the faculty coordinator of ${club.name}?` : `Remove the faculty coordinator from ${club.name}?`)) return;
    try { await assignClubFaculty(club.id, userId); }
    catch (e) { add(e?.message?.startsWith("Already")?e.message:"Couldn't assign faculty","error"); return; }
    logAudit(userId ? `Assigned club faculty (${club.name})` : `Removed club faculty (${club.name})`, u?.email||"");
    add(userId ? `${u?.name} is now faculty of ${club.name}` : `Faculty removed from ${club.name}`); load();
  };
  const inputCls = "w-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400";
  if (loading) return <SkeletonPage/>;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><div><h2 className="text-xl font-bold text-slate-800 dark:text-white">All Clubs</h2><p className="text-slate-400 text-sm">{clubs.length} club{clubs.length!==1?"s":""} · create clubs, assign admins and faculty</p></div><button onClick={()=>setShowForm(v=>!v)} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium"><Plus size={14}/>New Club</button></div>
      {showForm&&(<Card className="border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20"><div className="flex justify-between mb-3"><h3 className="font-semibold text-slate-800 dark:text-slate-200">New Club</h3><button onClick={()=>setShowForm(false)} className="text-slate-400 p-1" aria-label="Close"><X size={16}/></button></div>
        <div className="grid md:grid-cols-2 gap-3 mb-3">
          {[["Club Name","name"],["Category","category"],["Emoji","emoji"]].map(([label,key])=>(<div key={key}><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">{label}</label><input value={fields[key]} onChange={e=>setFields(f=>({...f,[key]:e.target.value}))} className={inputCls}/></div>))}
          <div><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">Level</label><select value={fields.level} onChange={e=>setFields(f=>({...f,level:e.target.value}))} className={inputCls}><option value="university">University</option><option value="institute">Institute</option></select></div>
          <div className="md:col-span-2"><label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block font-medium">University</label><select value={fields.university_id} onChange={e=>setFields(f=>({...f,university_id:e.target.value}))} className={inputCls}><option value="">Select university…</option>{unis.map(u=>(<option key={u.id} value={u.id}>{u.name}</option>))}</select></div>
        </div>
        <button onClick={createClub} className="bg-violet-600 text-white px-5 py-2 rounded-xl text-sm hover:bg-violet-700 active:scale-95 transition font-medium">Create Club</button>
      </Card>)}
      {clubs.length===0?<EmptyState emoji="🏆" title="No clubs yet" desc="Create the first club, then assign an admin." action="New Club" onAction={()=>setShowForm(true)}/>:(
        <div className="space-y-3">{clubs.map(c=>{ const admin = users.find(u=>u.id===c.admin_id); const fac = users.find(u=>u.id===c.faculty_id); return (
          <Card key={c.id}><div className="flex items-start gap-3 flex-wrap">
            <div className="w-11 h-11 rounded-xl bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center text-xl flex-shrink-0">{c.emoji}</div>
            <div className="flex-1 min-w-0"><p className="font-semibold text-slate-800 dark:text-slate-200">{c.name}</p><p className="text-xs text-slate-400">{c.category} · {c.university} · {c.level}</p><p className="text-xs mt-1 text-slate-500 dark:text-slate-400">Admin: {admin?<span className="font-medium">{admin.name}</span>:<span className="text-amber-600 dark:text-amber-400">none assigned</span>} · Faculty: {fac?<span className="font-medium">{fac.name}</span>:<span className="text-amber-600 dark:text-amber-400">none assigned</span>}</p></div>
            <div className="flex flex-col gap-2"><select aria-label={`Assign admin for ${c.name}`} value="" onChange={e=>assign(c,e.target.value)} className="text-xs border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 max-w-[11rem]"><option value="">{admin?"Change admin…":"Assign admin…"}</option>{candidates.map(u=>(<option key={u.id} value={u.id}>{u.name} ({u.email})</option>))}</select><select aria-label={`Assign faculty for ${c.name}`} value="" onChange={e=>assignFac(c,e.target.value)} className="text-xs border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 max-w-[11rem]"><option value="">{fac?"Change faculty…":"Assign faculty…"}</option>{fac&&<option value="__none__">Remove faculty</option>}{facultyCandidates.filter(u=>u.id!==c.faculty_id).map(u=>(<option key={u.id} value={u.id}>{u.name} ({u.email})</option>))}</select></div>
          </div></Card>); })}</div>
      )}
    </div>
  );
}

function TechAdminAnalytics() {
  const { add } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(supabaseEnabled);
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    fetchAnalytics().then(r=>{ if (alive) setData(r); }).catch(()=>add("Couldn't load analytics","error")).finally(()=>{ if (alive) setLoading(false); });
    return ()=>{ alive = false; };
  },[]);
  if (loading) return <SkeletonPage/>;
  const colors = ["bg-violet-500","bg-indigo-500","bg-blue-500","bg-cyan-500","bg-emerald-500","bg-amber-500"];
  const live = supabaseEnabled && data;
  const bars = live ? data.byUni.map((b,i)=>({...b,color:colors[i%colors.length]})) : [{label:"Amity",value:34,color:"bg-violet-500"},{label:"Chandigarh",value:51,color:"bg-indigo-500"},{label:"Manipal",value:62,color:"bg-blue-500"},{label:"VIT",value:78,color:"bg-cyan-500"}];
  const max = Math.max(1,...bars.map(b=>b.value));
  const growth = live ? data.growth : [{month:"Apr",users:820},{month:"May",users:940},{month:"Jun",users:1100},{month:"Jul",users:980},{month:"Aug",users:1340},{month:"Sep",users:1620}];
  const gmax = Math.max(1,...growth.map(g=>g.users));
  const stats = live
    ? [["Total Users",String(data.totalUsers),`+${data.newThisMonth} this month`,"from-violet-500 to-indigo-700"],["Events This Month",String(data.eventsThisMonth),`${data.publishedEvents} published overall`,"from-emerald-400 to-teal-600"],["Avg. Fill Rate",`${data.avgRate}%`,"Registered ÷ capacity","from-amber-400 to-orange-500"],["Registrations",String(data.regTotal),`${data.regThisMonth} this month`,"from-rose-400 to-pink-600"]]
    : [["Monthly Active Users","4.2K","+18% vs last month","from-violet-500 to-indigo-700"],["Events This Month","225","+31% growth","from-emerald-400 to-teal-600"],["Avg. Registration Rate","74%","Per event","from-amber-400 to-orange-500"],["New Signups","1.6K","This month","from-rose-400 to-pink-600"]];
  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">Analytics</h2><p className="text-slate-400 text-sm">Platform-level metrics</p></div>
      <div className="grid grid-cols-2 gap-3">{stats.map(([label,value,sub,g])=>(<StatCard key={label} label={label} value={value} sub={sub} gradient={`bg-gradient-to-br ${g}`}/>))}</div>
      <Card><h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-4">Published Events by University</h3>{bars.length===0?<p className="text-sm text-slate-400">No published events yet.</p>:<div className="space-y-3">{bars.map(b=>(<div key={b.label}><div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1"><span>{b.label}</span><span className="font-semibold text-slate-700 dark:text-slate-300">{b.value}</span></div><div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2.5"><div className={`${b.color} h-2.5 rounded-full`} style={{width:`${(b.value/max)*100}%`}}/></div></div>))}</div>}</Card>
      <Card><h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-4">{live?"New Users per Month":"User Growth (6 Months)"}</h3><div className="flex items-end gap-3 h-32">{growth.map(g=>(<div key={g.month} className="flex-1 flex flex-col items-center gap-1"><p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{g.users>=1000?(g.users/1000).toFixed(1)+"K":g.users}</p><div className="w-full rounded-t-lg bg-violet-500 dark:bg-violet-600" style={{height:`${Math.max(2,(g.users/gmax)*96)}px`}}/><p className="text-xs text-slate-400">{g.month}</p></div>))}</div></Card>
    </div>
  );
}

function TechAdminSettings() {
  const { settings, setSettings, reload } = useSettings();
  const [s, setS] = useState({ ...settings, maxClubs: String(settings.maxClubs), idleMinutes: String(settings.idleMinutes) });
  const [saving, setSaving] = useState(false);
  const { add } = useToast();
  useEffect(()=>{ setS({ ...settings, maxClubs: String(settings.maxClubs), idleMinutes: String(settings.idleMinutes) }); },[settings]);
  const toggle = (key) => setS(x=>({...x,[key]:!x[key]}));
  const Tog = ({on,onClick,label}) => (<button onClick={onClick} role="switch" aria-checked={on} aria-label={label} className={`w-11 h-6 rounded-full transition-colors flex-shrink-0 relative ${on?"bg-violet-600":"bg-slate-200 dark:bg-slate-600"}`}><div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all shadow-sm ${on?"left-6":"left-1"}`}/></button>);
  const save = async () => {
    const maxClubs = parseInt(s.maxClubs), idleMinutes = parseInt(s.idleMinutes);
    if (!(maxClubs>=1&&maxClubs<=1000)){add("Max clubs must be between 1 and 1000","error");return;}
    if (!(idleMinutes>=5&&idleMinutes<=240)){add("Auto sign-out must be between 5 and 240 minutes","error");return;}
    if (!s.otpEmail&&!s.otpSMS){add("Keep at least one sign-in method enabled","error");return;}
    if (s.maintenanceMode&&!settings.maintenanceMode&&!window.confirm("Turn on maintenance mode? Everyone except Tech Admins will be locked out.")) return;
    const next = { otpEmail:s.otpEmail, otpSMS:s.otpSMS, guestBrowse:s.guestBrowse, autoApprove:s.autoApprove, maintenanceMode:s.maintenanceMode, maxClubs, idleMinutes };
    setSaving(true);
    try { if (supabaseEnabled) await saveSettings(next); setSettings(next); if (supabaseEnabled) reload(); add("Settings saved ✓"); }
    catch { add("Couldn't save settings","error"); }
    finally { setSaving(false); }
  };
  const row = (key,label,desc) => (<div key={key} className="flex items-center justify-between"><div><p className="text-sm font-medium text-slate-800 dark:text-slate-200">{label}</p><p className="text-xs text-slate-400">{desc}</p></div><Tog on={s[key]} onClick={()=>toggle(key)} label={label}/></div>);
  const numCls = "w-32 border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400";
  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold text-slate-800 dark:text-white">System Settings</h2><p className="text-slate-400 text-sm">Global platform configuration</p></div>
      <Card><h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-4">Authentication</h3><div className="space-y-4">{row("otpEmail","Email OTP","Show email sign-in")}{row("otpSMS","SMS OTP","Show phone sign-in")}{row("guestBrowse","Guest Browsing","Let signed-out visitors view events and clubs")}</div></Card>
      <Card><h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-4">Events &amp; Sessions</h3><div className="space-y-4">{row("autoApprove","Auto-Approve Club Events","Club events publish immediately, without faculty approval")}
        <div><label htmlFor="set-max" className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 block font-medium">Max Clubs per University</label><input id="set-max" value={s.maxClubs} onChange={e=>setS(x=>({...x,maxClubs:e.target.value}))} type="number" min="1" max="1000" className={numCls}/></div>
        <div><label htmlFor="set-idle" className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 block font-medium">Auto sign-out after inactivity (minutes)</label><input id="set-idle" value={s.idleMinutes} onChange={e=>setS(x=>({...x,idleMinutes:e.target.value}))} type="number" min="5" max="240" className={numCls}/></div></div></Card>
      <Card className="border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/10"><h3 className="font-semibold text-rose-800 dark:text-rose-300 mb-3 flex items-center gap-2"><AlertTriangle size={16}/>Danger Zone</h3><div className="flex items-center justify-between"><div><p className="text-sm font-medium text-rose-800 dark:text-rose-300">Maintenance Mode</p><p className="text-xs text-rose-400">Locks everyone except Tech Admins out of the app</p></div><Tog on={s.maintenanceMode} onClick={()=>toggle("maintenanceMode")} label="Maintenance mode"/></div></Card>
      <p className="text-xs text-slate-400">Hiding a sign-in method here only removes it from the app. To disable it at the source, turn the provider off in your Supabase Auth settings.</p>
      <button onClick={save} disabled={saving} className="w-full bg-violet-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-violet-700 active:scale-95 transition disabled:opacity-60">{saving?"Saving…":"Save All Settings"}</button>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

const PORTALS = [
  {id:"student",label:"Student",icon:User},
  {id:"club",label:"Club Admin",icon:Users},
  {id:"faculty",label:"Faculty",icon:BookOpen},
  {id:"techAdmin",label:"Tech Admin",icon:Shield},
];
const PORTAL_USERS = {
  student:{name:"Aryan Gupta",sub:"BTech CSE · 3rd Year"},
  club:{name:"Tech Society",sub:"Club Admin"},
  faculty:{name:"Dr. Priya Kapoor",sub:"Faculty Coordinator"},
  techAdmin:{name:"Tech Team",sub:"Platform Administrator"},
};

// ─── SESSION TIMEOUT ──────────────────────────────────────────────────────────
const IDLE_LIMIT_MS = 30 * 60 * 1000;   // sign out after 30 min of inactivity
const IDLE_WARN_MS = 2 * 60 * 1000;     // warn 2 min before

function useIdleTimeout(active, onTimeout, limitMs = IDLE_LIMIT_MS) {
  const [warning, setWarning] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const last = useRef(Date.now());
  const warned = useRef(false);
  const cb = useRef(onTimeout);
  cb.current = onTimeout;
  const lim = useRef(limitMs);
  lim.current = limitMs;
  useEffect(() => {
    if (!active) { warned.current = false; setWarning(false); return; }
    last.current = Date.now();
    const bump = () => { if (!warned.current) last.current = Date.now(); };
    const evs = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    evs.forEach(e => window.addEventListener(e, bump, { passive: true }));
    const tick = setInterval(() => {
      const idle = Date.now() - last.current;
      const limit = lim.current, warnAt = limit - Math.min(IDLE_WARN_MS, limit / 4);
      if (idle >= limit) { warned.current = false; setWarning(false); cb.current(); }
      else if (idle >= warnAt) { warned.current = true; setWarning(true); setRemaining(Math.ceil((limit - idle) / 1000)); }
    }, 1000);
    return () => { evs.forEach(e => window.removeEventListener(e, bump)); clearInterval(tick); };
  }, [active]);
  const stay = useCallback(() => { last.current = Date.now(); warned.current = false; setWarning(false); }, []);
  return { warning, remaining, stay };
}

function SessionWarning({ remaining, onStay, onLogout }) {
  const m = Math.floor(remaining / 60), sec = String(remaining % 60).padStart(2, "0");
  return (
    <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="sess-title">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-sm text-center">
        <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mx-auto mb-3"><AlertTriangle size={22} className="text-amber-600"/></div>
        <h3 id="sess-title" className="font-bold text-slate-800 dark:text-white text-lg">Still there?</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">You'll be signed out for inactivity in <span className="font-semibold tabular-nums">{m}:{sec}</span>.</p>
        <div className="flex gap-2 mt-5">
          <button onClick={onLogout} className="flex-1 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 py-2.5 rounded-xl text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition">Sign out</button>
          <button onClick={onStay} autoFocus className="flex-1 bg-violet-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-violet-700 transition">Stay signed in</button>
        </div>
      </div>
    </div>
  );
}

function AppShell({ session = null, onAuthDone, onLogout }) {
  const [screen, setScreen] = useState(session ? "app" : "university");
  const [selectedUniversity, setSelectedUniversity] = useState(null);
  const [isGuest, setIsGuest] = useState(session?.isGuest ?? false);
  const [portal, setPortal] = useState(session?.role ?? "student");
  const [page, setPage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { isDark, toggle: toggleDark } = useTheme();
  const { add } = useToast();

  const goToPage = useCallback((p)=>{setPage(p);setSidebarOpen(false);window.history.pushState({page:p},"");},[]);
  useEffect(()=>{ const onPop=(e)=>{ setPage(e.state?.page||"dashboard"); setSidebarOpen(false); }; window.addEventListener("popstate",onPop); return ()=>window.removeEventListener("popstate",onPop); },[]);
  const handleLoginRequired = useCallback(()=>{setScreen("auth");},[]);
  const { profile: myProfile } = useMyProfile();
  const notifState = useNotifications(screen==="app"&&!isGuest);
  const unreadNotifs = notifState.notifs.filter(n=>!n.read).length;
  const { settings: platformSettings } = useSettings();
  const handleLogout = useCallback(()=>{ if (onLogout) onLogout(); else setScreen("university"); },[onLogout]);
  const idle = useIdleTimeout(screen==="app"&&!isGuest, ()=>{ add("Signed out due to inactivity","info"); handleLogout(); }, (supabaseEnabled?platformSettings.idleMinutes:30)*60*1000);

  if (screen==="university") return <UniversitySelector onSelect={u=>{setSelectedUniversity(u);setScreen("auth");}}/>;
  if (screen==="auth") return <AuthScreen university={selectedUniversity||(supabaseEnabled?{id:null,name:"ClubSphere",logo:"🎓"}:UNIVERSITIES[0])} onAuth={role=>{ if (onAuthDone) onAuthDone(role,false); else {setPortal(role);setIsGuest(false);setScreen("app");setPage("dashboard");} add("Welcome back! 👋"); }} onGuest={()=>{ if (onAuthDone) onAuthDone("student",true); else {setPortal("student");setIsGuest(true);setScreen("app");setPage("dashboard");} add("Browsing as guest","info"); }} onBack={()=>setScreen(session?"app":"university")}/>;

  const navItems = NAV[portal];
  const user = supabaseEnabled ? { name: myProfile.name||myProfile.email||myProfile.phone||"New user", sub: portal==="student" ? ([myProfile.branch,myProfile.year].filter(Boolean).join(" · ")||"Student") : PORTAL_USERS[portal].sub } : PORTAL_USERS[portal];
  const isTechAdmin = portal==="techAdmin";
  const sidebarBg = isTechAdmin?"bg-slate-900":"bg-indigo-950";
  const sidebarBorder = isTechAdmin?"border-slate-800":"border-indigo-900";
  const sidebarText = isTechAdmin?"text-slate-400 hover:bg-slate-800 hover:text-white":"text-indigo-300 hover:bg-indigo-900 hover:text-white";

  const renderContent = () => {
    if (portal==="student") {
      if (page==="dashboard") return <StudentDashboard setPage={goToPage} isGuest={isGuest} onLoginRequired={handleLoginRequired} unread={unreadNotifs}/>;
      if (page==="clubs") return <ExploreClubs isGuest={isGuest} onLoginRequired={handleLoginRequired}/>;
      if (page==="applications") return isGuest?<EmptyState emoji="🔒" title="Sign in required" desc="Create an account to track your registrations." action="Sign In" onAction={handleLoginRequired}/>:<StudentApplications/>;
      if (page==="messages") return isGuest?<EmptyState emoji="🔒" title="Sign in required" desc="Sign in to view your notifications." action="Sign In" onAction={handleLoginRequired}/>:<NotificationsPage notifs={notifState.notifs} markRead={notifState.markRead} markAll={notifState.markAll}/>;
      if (page==="profile") return isGuest?<EmptyState emoji="🔒" title="Sign in required" desc="Sign in to view your profile." action="Sign In" onAction={handleLoginRequired}/>:<StudentProfile/>;
    }
    if (portal==="club") {
      if (page==="dashboard") return <ClubDashboard setPage={goToPage}/>;
      if (page==="events") return <ClubAllEvents/>;
      if (page==="applications") return <RegistrationsPage/>;
      if (page==="announcements") return <AnnouncementsPage/>;
      if (page==="profile") return <ClubProfile/>;
      if (page==="messages") return <NotificationsPage notifs={notifState.notifs} markRead={notifState.markRead} markAll={notifState.markAll}/>;
      if (page==="recruitment") return <TeamRecruitmentPage/>;
    }
    if (portal==="faculty") {
      if (page==="dashboard") return <FacultyDashboard setPage={goToPage}/>;
      if (page==="eventmgmt") return <EventManagementPage/>;
      if (page==="applications") return <RegistrationsPage/>;
      if (page==="audit") return <AuditTrailPage/>;
      if (page==="profile") return <FacultyProfile/>;
      if (page==="messages") return <NotificationsPage notifs={notifState.notifs} markRead={notifState.markRead} markAll={notifState.markAll}/>;
      if (page==="recruitment") return <TeamRecruitmentPage/>;
    }
    if (portal==="techAdmin") {
      if (page==="dashboard") return <TechAdminDashboard setPage={goToPage}/>;
      if (page==="universities") return <TechAdminUniversities/>;
      if (page==="users") return <TechAdminUsers/>;
      if (page==="clubs") return supabaseEnabled ? <TechAdminClubs/> : <ExploreClubs isGuest={false} onLoginRequired={()=>{}}/>;
      if (page==="analytics") return <TechAdminAnalytics/>;
      if (page==="settings") return <TechAdminSettings/>;
    }
    return null;
  };

  return (
    <div className={`flex flex-col h-screen overflow-hidden ${isDark?"dark bg-slate-900":"bg-slate-50"}`}>
      {notifOpen&&<NotificationsPanel onClose={()=>setNotifOpen(false)} notifs={notifState.notifs} markRead={notifState.markRead} markAll={notifState.markAll}/>}
      {idle.warning&&<SessionWarning remaining={idle.remaining} onStay={idle.stay} onLogout={handleLogout}/>}
      <div className="flex-shrink-0 bg-indigo-950 dark:bg-slate-950 flex items-center justify-center gap-1 py-2 px-4">
        <span className="text-indigo-500 text-xs mr-2 font-medium hidden sm:block">Portal:</span>
        {PORTALS.filter(p=>p.id===portal).map(p=>{const Icon=p.icon;return(<span key={p.id} aria-current="true" className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-violet-600 text-white shadow-lg"><Icon size={13}/><span className="hidden sm:inline">{p.label}</span><span className="sm:hidden">{p.label.split(" ")[0]}</span></span>);})}
        <button onClick={handleLogout} className="ml-3 flex items-center gap-1 text-indigo-400 hover:text-white text-xs transition"><LogOut size={13}/><span className="hidden sm:inline">Logout</span></button>
      </div>
      {isGuest&&<GuestBanner onLogin={handleLoginRequired}/>}
      <div className="flex flex-1 overflow-hidden">
        <aside className={`${sidebarOpen?"translate-x-0":"-translate-x-full"} md:translate-x-0 fixed md:relative z-30 h-full w-56 ${sidebarBg} flex flex-col flex-shrink-0 transition-transform duration-200 ease-in-out`}>
          <div className={`p-4 border-b ${sidebarBorder} flex-shrink-0`}><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center font-bold text-white text-sm flex-shrink-0">CS</div><div><p className="font-bold text-white text-sm">ClubSphere</p><p className={`text-xs ${isTechAdmin?"text-slate-500":"text-indigo-400"}`}>{isTechAdmin?"Platform Admin":selectedUniversity?.name||myProfile.university||"ClubSphere"}</p></div></div></div>
          <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
            {navItems.map(item=>{const Icon=item.icon;const active=page===item.id;return(<button key={item.id} onClick={()=>goToPage(item.id)} aria-current={active?"page":undefined} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active?"bg-violet-600 text-white":sidebarText}`}><Icon size={15} className="flex-shrink-0"/><span className="flex-1 text-left">{item.label}</span>{item.id==="messages"&&unreadNotifs>0&&<span className={`text-xs min-w-[1.25rem] h-5 px-1 rounded-full flex items-center justify-center font-bold flex-shrink-0 ${active?"bg-white/20 text-white":"bg-violet-600 text-white"}`}>{unreadNotifs}</span>}</button>);})}
          </nav>
          <div className={`p-3 border-t ${sidebarBorder} flex-shrink-0`}><div className="flex items-center gap-3 px-2 py-1.5"><div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">{user.name[0]}</div><div className="flex-1 min-w-0"><p className="text-xs font-semibold text-white truncate">{user.name}</p><p className={`text-xs truncate ${isTechAdmin?"text-slate-500":"text-indigo-400"}`}>{user.sub}</p></div></div></div>
        </aside>
        {sidebarOpen&&<div className="fixed inset-0 z-20 bg-black/50 md:hidden" onClick={()=>setSidebarOpen(false)}/>}
        <main className="flex-1 flex flex-col overflow-hidden min-w-0">
          <header className="bg-white dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700 px-4 py-3 flex items-center gap-3 flex-shrink-0">
            <button className="md:hidden text-slate-500 dark:text-slate-400 hover:text-slate-700 p-1" onClick={()=>setSidebarOpen(true)}><Menu size={20}/></button>
            <div className="flex-1 relative max-w-xs"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/><input placeholder="Search…" className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"/></div>
            <div className="ml-auto flex items-center gap-2">
              {portal==="club"&&!isGuest&&<button onClick={()=>goToPage("events")} className="hidden sm:flex items-center gap-1.5 bg-violet-600 text-white text-sm px-3 py-2 rounded-lg hover:bg-violet-700 active:scale-95 transition font-medium"><Plus size={14}/>New Event</button>}
              <button onClick={toggleDark} className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition">{isDark?<Sun size={18}/>:<Moon size={18}/>}</button>
              <button onClick={()=>setNotifOpen(v=>!v)} className="relative p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition">
                <Bell size={18}/>
                {unreadNotifs>0&&<span className="absolute top-1.5 right-1.5 w-4 h-4 bg-violet-600 rounded-full text-white text-xs flex items-center justify-center font-bold" style={{fontSize:"9px"}}>{unreadNotifs}</span>}
              </button>
            </div>
          </header>
          <div className="flex-1 overflow-y-auto p-4 md:p-6"><PageWrapper pageKey={`${portal}-${page}`}>{renderContent()}</PageWrapper></div>
        </main>
      </div>
    </div>
  );
}

function RootRouterInner() {
  const [screen, setScreen] = useState("landing");
  const [session, setSession] = useState(null); // { role, isGuest }
  const [booting, setBooting] = useState(supabaseEnabled);
  const { settings } = useSettings();

  // Restore an existing Supabase session on load / refresh
  useEffect(()=>{
    if (!supabaseEnabled) return;
    let alive = true;
    getCurrentSession().then(r=>{ if (alive&&r) setSession({role:r.role,isGuest:false}); }).finally(()=>{ if (alive) setBooting(false); });
    return ()=>{ alive = false; };
  },[]);

  const handleAuthDone = (role, isGuest) => {
    setSession({ role, isGuest });
    setScreen(isGuest ? "app" : "onboarding");
  };
  const handleLogout = async () => { try { await disablePush(); } catch {} await signOut(); setSession(null); setScreen("university"); };
  const handleGetStarted = () => setScreen(session&&!session.isGuest ? "app" : "university");

  const screens = {
    landing: <LandingPage
      onGetStarted={handleGetStarted}
      onPricing={()=>setScreen("pricing")}
      onPrivacy={()=>setScreen("privacy")}
      onTerms={()=>setScreen("terms")}
    />,
    pricing: <PricingPage onBack={()=>setScreen("landing")} onGetStarted={handleGetStarted}/>,
    privacy: <PrivacyPage onBack={()=>setScreen("landing")}/>,
    terms: <TermsPage onBack={()=>setScreen("landing")}/>,
    onboarding: <OnboardingFlow role={session?.role||"student"} onDone={()=>setScreen("app")}/>,
    university: <AppShell key="anon" onAuthDone={handleAuthDone}/>,
    app: <AppShell key={`${session?.role}-${session?.isGuest}`} session={session} onAuthDone={handleAuthDone} onLogout={handleLogout}/>,
  };
  if (booting) return <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950"><RefreshCw size={20} className="animate-spin text-violet-500" aria-label="Loading"/></div>;
  if (supabaseEnabled && settings.maintenanceMode && session?.role!=="techAdmin" && screen!=="university") {
    return <MaintenanceScreen signedIn={!!session} onAdminSignIn={()=>setScreen("university")} onSignOut={handleLogout}/>;
  }
  return <ProfileProvider session={session}>{screens[screen] || screens.landing}</ProfileProvider>;
}

function RootRouter() { return <SettingsProvider><RootRouterInner/></SettingsProvider>; }

export default function App() {
  const [isDark, setIsDark] = useState(()=>{try{return localStorage.getItem("cs-theme")==="dark"||(!localStorage.getItem("cs-theme")&&window.matchMedia("(prefers-color-scheme: dark)").matches);}catch{return false;}});
  const toggle = useCallback(()=>{setIsDark(d=>{const next=!d;try{localStorage.setItem("cs-theme",next?"dark":"light");}catch{}return next;});},[]);
  return (
    <ThemeCtx.Provider value={{isDark,toggle}}>
      <ToastProvider><RootRouter/></ToastProvider>
    </ThemeCtx.Provider>
  );
}

// ─── BATCH 3: LANDING, PRICING, PRIVACY, TERMS, ONBOARDING ───────────────────

function LandingPage({ onGetStarted, onPricing, onPrivacy, onTerms }) {
  const { isDark, toggle } = useTheme();
  const [mobileMenu, setMobileMenu] = useState(false);
  const features = [
    { role: "Students", emoji: "🎓", color: "from-violet-500 to-indigo-600", items: ["Browse all university clubs", "Register for events in one tap", "Get QR tickets & certificates", "Follow clubs for updates", "Track all your applications"] },
    { role: "Club Admins", emoji: "🏆", color: "from-amber-500 to-orange-500", items: ["Create & manage events", "Auto-approve registrations", "Mark attendance digitally", "Post announcements to followers", "Export data as CSV"] },
    { role: "Faculty", emoji: "🎯", color: "from-emerald-500 to-teal-600", items: ["Approve events with one click", "Full audit trail of decisions", "View all registrations", "Update club descriptions", "Platform-level oversight"] },
  ];
  const steps = [
    { n: "1", title: "University selects ClubSphere", desc: "We onboard your university in under 24 hours. All clubs, events, and students migrated seamlessly.", emoji: "🏛️" },
    { n: "2", title: "Students sign up via OTP", desc: "Students log in with their college email or phone number — no passwords, no friction.", emoji: "📱" },
    { n: "3", title: "Clubs go live immediately", desc: "Club admins create events, students register, faculty approve. Everything in one place.", emoji: "🚀" },
  ];
  const testimonials = [
    { name: "Aryan Gupta", role: "Student, Amity University", quote: "I used to miss events because I didn't know about them. ClubSphere changed that completely.", avatar: "A" },
    { name: "Vikram Nair", role: "President, Tech Society", quote: "Managing 200 registrations used to take days. Now it's automatic and I can focus on the event itself.", avatar: "V" },
    { name: "Dr. Priya Kapoor", role: "Faculty Coordinator", quote: "The audit trail alone is worth it. I can track every decision I've made across all club events.", avatar: "P" },
  ];
  const stats = [
    { value: "4+", label: "Universities" },
    { value: "115+", label: "Active Clubs" },
    { value: "12K+", label: "Students" },
    { value: "225+", label: "Events / Month" },
  ];

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950 text-white" : "bg-white text-slate-900"}`}>
      {/* Nav */}
      <nav className="sticky top-0 z-50 backdrop-blur-md bg-white/90 dark:bg-slate-950/90 border-b border-slate-100 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-white font-black text-sm">CS</div>
            <span className="font-black text-lg tracking-tight text-slate-900 dark:text-white">ClubSphere</span>
          </div>
          <div className="hidden md:flex items-center gap-6 ml-6">
            {[["Features","#features"],["Pricing","#pricing"],["About","#about"]].map(([label, href]) => (
              <a key={label} href={href} onClick={label === "Pricing" ? (e) => { e.preventDefault(); onPricing(); } : undefined}
                className="text-sm text-slate-600 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 transition font-medium">{label}</a>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={toggle} className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">{isDark ? <Sun size={16}/> : <Moon size={16}/>}</button>
            <button onClick={onGetStarted} className="hidden sm:block text-sm font-semibold text-violet-600 dark:text-violet-400 hover:underline px-3 py-1.5">Sign in</button>
            <button onClick={onGetStarted} className="bg-violet-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-violet-700 active:scale-95 transition">Get Started</button>
            <button onClick={() => setMobileMenu(v => !v)} className="md:hidden p-2 text-slate-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><Menu size={18}/></button>
          </div>
        </div>
        {mobileMenu && (
          <div className="md:hidden border-t border-slate-100 dark:border-slate-800 px-4 py-3 space-y-2 bg-white dark:bg-slate-950">
            {["Features","Pricing","Privacy","Terms"].map(l => (
              <button key={l} onClick={() => { setMobileMenu(false); if(l==="Pricing")onPricing(); if(l==="Privacy")onPrivacy(); if(l==="Terms")onTerms(); }}
                className="block w-full text-left text-sm text-slate-600 dark:text-slate-400 py-2 font-medium">{l}</button>
            ))}
          </div>
        )}
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden pt-16 pb-20 px-4">
        <div className="absolute inset-0 pointer-events-none" style={{background: isDark ? "radial-gradient(ellipse at 50% 0%, rgba(124,58,237,0.15) 0%, transparent 70%)" : "radial-gradient(ellipse at 50% 0%, rgba(124,58,237,0.08) 0%, transparent 70%)"}}/>
        <div className="max-w-4xl mx-auto text-center relative">
          <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-6 leading-tight">
            One platform for<br/>
            <span className="text-transparent bg-clip-text" style={{backgroundImage: "linear-gradient(135deg, #7c3aed, #4f46e5)"}}>every university club</span>
          </h1>
          <p className="text-lg md:text-xl text-slate-500 dark:text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            ClubSphere connects students, club admins, and faculty coordinators in one seamless platform. Discover clubs, register for events, and manage everything — from a single dashboard.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={onGetStarted} className="bg-violet-600 text-white font-bold px-8 py-4 rounded-2xl text-base hover:bg-violet-700 active:scale-95 transition shadow-lg shadow-violet-200 dark:shadow-violet-900/30">
              Get Started Free →
            </button>
            <button onClick={onPricing} className="border-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold px-8 py-4 rounded-2xl text-base hover:border-violet-300 dark:hover:border-violet-600 transition">
              View Pricing
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-4">No credit card required · Free for students</p>
        </div>

        {/* Mock UI preview */}
        <div className="max-w-3xl mx-auto mt-14">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden" style={{background: isDark ? "#1e293b" : "#f8fafc"}}>
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <div className="flex gap-1.5"><div className="w-3 h-3 rounded-full bg-rose-400"/><div className="w-3 h-3 rounded-full bg-amber-400"/><div className="w-3 h-3 rounded-full bg-emerald-400"/></div>
              <div className="flex-1 bg-slate-100 dark:bg-slate-700 rounded-lg h-6 mx-4"/>
            </div>
            <div className="flex" style={{minHeight: "220px"}}>
              <div className="w-44 bg-indigo-950 p-3 hidden sm:block flex-shrink-0">
                <div className="flex items-center gap-2 mb-4"><div className="w-6 h-6 rounded bg-violet-600 flex-shrink-0"/><div className="h-3 bg-indigo-800 rounded flex-1"/></div>
                {["Dashboard","Explore Clubs","Applications","Messages"].map((item,i) => (
                  <div key={item} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg mb-1 ${i===0?"bg-violet-600":""}`}>
                    <div className="w-3 h-3 rounded bg-indigo-700 flex-shrink-0"/>
                    <div className={`h-2.5 rounded flex-1 ${i===0?"bg-violet-400":"bg-indigo-800"}`}/>
                  </div>
                ))}
              </div>
              <div className="flex-1 p-4 space-y-3">
                <div className="rounded-xl p-4" style={{background:"linear-gradient(135deg,#1e1b4b,#4c1d95)"}}>
                  <div className="h-3 bg-white/30 rounded w-1/3 mb-2"/>
                  <div className="h-5 bg-white/50 rounded w-2/3 mb-1"/>
                  <div className="h-2.5 bg-white/20 rounded w-1/2"/>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {["from-violet-500 to-indigo-600","from-amber-400 to-orange-500","from-emerald-400 to-teal-500","from-rose-400 to-pink-600"].map((g,i) => (
                    <div key={i} className={`bg-gradient-to-br ${g} rounded-xl p-3`}><div className="h-2 bg-white/30 rounded w-1/2 mb-1.5"/><div className="h-5 bg-white/50 rounded w-1/3"/></div>
                  ))}
                </div>
                <div className="bg-white dark:bg-slate-700 rounded-xl p-3 border border-slate-100 dark:border-slate-600">
                  {[1,2,3].map(i => (<div key={i} className="flex items-center gap-2 py-1.5"><div className="w-6 h-6 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex-shrink-0"/><div className="flex-1 space-y-1"><div className="h-2.5 bg-slate-200 dark:bg-slate-600 rounded w-3/4"/><div className="h-2 bg-slate-100 dark:bg-slate-700 rounded w-1/2"/></div></div>))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-black mb-3">Built for everyone on campus</h2>
            <p className="text-slate-500 dark:text-slate-400">Three portals, one platform. Each role gets exactly what they need.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {features.map(f => (
              <div key={f.role} className={`rounded-2xl p-6 text-white bg-gradient-to-br ${f.color}`}>
                <div className="text-3xl mb-3">{f.emoji}</div>
                <h3 className="text-xl font-bold mb-4">{f.role}</h3>
                <ul className="space-y-2">
                  {f.items.map(item => (
                    <li key={item} className="flex items-center gap-2 text-sm opacity-90">
                      <CheckCircle size={14} className="flex-shrink-0 opacity-80"/>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className={`py-20 px-4 ${isDark ? "bg-slate-900" : "bg-slate-50"}`}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-black mb-3">Up and running in 24 hours</h2>
            <p className="text-slate-500 dark:text-slate-400">No lengthy IT integrations. No complex setup. Just results.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {steps.map(s => (
              <div key={s.n} className="text-center">
                <div className="text-4xl mb-4">{s.emoji}</div>
                <div className="w-8 h-8 rounded-full bg-violet-600 text-white text-sm font-bold flex items-center justify-center mx-auto mb-3">{s.n}</div>
                <h3 className="font-bold text-lg mb-2">{s.title}</h3>
                <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing preview */}
      <section id="pricing" className={`py-20 px-4 ${isDark ? "bg-slate-900" : "bg-slate-50"}`}>
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-black mb-3">Simple, transparent pricing</h2>
          <p className="text-slate-500 dark:text-slate-400 mb-10">Free for students. Universities pay a flat annual fee.</p>
          <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {[
              { name: "Student", price: "Free", desc: "Forever free for students", features: ["Browse all clubs", "Register for events", "QR tickets", "Certificates"], cta: "Sign up free", highlight: false },
              { name: "University", price: "₹49,999", desc: "per university / year", features: ["Unlimited clubs", "Unlimited events", "All 4 portals", "Priority support", "Custom branding"], cta: "Contact sales", highlight: true },
              { name: "Enterprise", price: "Custom", desc: "for multi-campus networks", features: ["Everything in University", "Multi-campus support", "SLA guarantee", "Dedicated success manager", "API access"], cta: "Talk to us", highlight: false },
            ].map(p => (
              <div key={p.name} className={`rounded-2xl p-6 border text-left transition-transform hover:-translate-y-1 ${p.highlight ? "bg-violet-600 border-violet-500 text-white" : isDark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100 shadow-sm"}`}>
                <p className={`text-xs font-bold uppercase tracking-wide mb-2 ${p.highlight ? "text-violet-200" : "text-violet-600 dark:text-violet-400"}`}>{p.name}</p>
                <p className={`text-3xl font-black mb-1 ${p.highlight ? "text-white" : ""}`}>{p.price}</p>
                <p className={`text-xs mb-5 ${p.highlight ? "text-violet-200" : "text-slate-400"}`}>{p.desc}</p>
                <ul className="space-y-2 mb-6">
                  {p.features.map(f => (
                    <li key={f} className={`flex items-center gap-2 text-sm ${p.highlight ? "text-violet-100" : isDark ? "text-slate-300" : "text-slate-600"}`}>
                      <CheckCircle size={13} className={p.highlight ? "text-violet-200" : "text-violet-500"}/>{f}
                    </li>
                  ))}
                </ul>
                <button onClick={onGetStarted} className={`w-full py-2.5 rounded-xl text-sm font-semibold transition active:scale-95 ${p.highlight ? "bg-white text-violet-600 hover:bg-violet-50" : "bg-violet-600 text-white hover:bg-violet-700"}`}>{p.cta}</button>
              </div>
            ))}
          </div>
          <button onClick={onPricing} className="mt-8 text-violet-600 dark:text-violet-400 text-sm font-medium hover:underline">View full pricing details →</button>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <div className="rounded-3xl p-10 text-white" style={{background:"linear-gradient(135deg,#1e1b4b 0%,#4c1d95 100%)"}}>
            <h2 className="text-3xl md:text-4xl font-black mb-3">Ready to transform campus life?</h2>
            <p className="text-indigo-200 mb-8 text-lg">Bring your clubs and events onto one platform</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button onClick={onGetStarted} className="bg-white text-violet-700 font-bold px-8 py-4 rounded-2xl text-base hover:bg-violet-50 active:scale-95 transition">Get Started Free →</button>
              <button className="border-2 border-white/30 text-white font-semibold px-8 py-4 rounded-2xl text-base hover:border-white/60 transition">Schedule a Demo</button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={`border-t py-10 px-4 ${isDark ? "border-slate-800 bg-slate-950" : "border-slate-100 bg-slate-50"}`}>
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center text-white font-black text-xs">CS</div>
              <span className="font-black text-slate-800 dark:text-white">ClubSphere</span>
              <span className="text-slate-400 text-sm">© 2025</span>
            </div>
            <div className="flex items-center gap-6">
              {[["Pricing", onPricing], ["Privacy Policy", onPrivacy], ["Terms of Service", onTerms]].map(([label, fn]) => (
                <button key={label} onClick={fn} className="text-sm text-slate-500 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 transition">{label}</button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function PricingPage({ onBack, onGetStarted }) {
  const { isDark } = useTheme();
  const plans = [
    { name: "Student", price: "Free", period: "forever", desc: "Everything a student needs to discover and participate in campus life.", features: ["Browse all university clubs", "Register for events", "QR entry tickets", "Participation certificates", "Follow clubs for announcements", "View club team & info"], cta: "Sign up free", highlight: false },
    { name: "University", price: "₹49,999", period: "/ year", desc: "Full platform for one university with unlimited clubs, events, and users.", features: ["Everything in Student", "Unlimited clubs & events", "Club Admin portal", "Faculty Coordinator portal", "Attendance tracking", "CSV data exports", "Announcements system", "Priority email support", "Custom university branding"], cta: "Contact Sales", highlight: true },
    { name: "Enterprise", price: "Custom", period: "", desc: "For university groups, consortiums, and multi-campus networks.", features: ["Everything in University", "Multi-campus management", "Tech Admin portal", "99.9% SLA guarantee", "Dedicated success manager", "SSO / LDAP integration", "API access", "Custom contracts & billing"], cta: "Talk to Us", highlight: false },
  ];
  const faqs = [
    { q: "Is ClubSphere really free for students?", a: "Yes — students never pay anything. ClubSphere is funded by the university subscription, so students get full access at no cost." },
    { q: "How long does onboarding take?", a: "Most universities are fully live within 24 hours. We handle the setup, data migration, and training for club admins and faculty coordinators." },
    { q: "Can we try before committing?", a: "Absolutely. We offer a 30-day free pilot for universities. No credit card, no commitment." },
    { q: "What happens to our data if we cancel?", a: "You own your data. We'll provide a full export of all users, events, and registrations in standard formats before account closure." },
  ];
  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950 text-white" : "bg-white text-slate-900"}`}>
      <div className="max-w-6xl mx-auto px-4 py-6">
        <button onClick={onBack} className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-violet-600 transition mb-8"><ArrowRight size={14} className="rotate-180"/>Back</button>
        <div className="text-center mb-14">
          <h1 className="text-4xl md:text-5xl font-black mb-4">Pricing</h1>
          <p className="text-slate-500 dark:text-slate-400 text-lg">Free for students. Simple annual pricing for universities.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {plans.map(p => (
            <div key={p.name} className={`rounded-2xl p-7 border flex flex-col ${p.highlight ? "bg-violet-600 border-violet-500 text-white shadow-2xl shadow-violet-200 dark:shadow-violet-900/30 md:-translate-y-2" : isDark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-200 shadow-sm"}`}>
              <p className={`text-xs font-bold uppercase tracking-widest mb-2 ${p.highlight ? "text-violet-200" : "text-violet-600 dark:text-violet-400"}`}>{p.name}</p>
              <div className="mb-2"><span className={`text-4xl font-black ${p.highlight ? "text-white" : ""}`}>{p.price}</span>{p.period && <span className={`text-sm ml-1 ${p.highlight ? "text-violet-200" : "text-slate-400"}`}>{p.period}</span>}</div>
              <p className={`text-sm mb-6 leading-relaxed ${p.highlight ? "text-violet-100" : "text-slate-500 dark:text-slate-400"}`}>{p.desc}</p>
              <ul className="space-y-2.5 mb-8 flex-1">
                {p.features.map(f => (<li key={f} className={`flex items-center gap-2 text-sm ${p.highlight ? "text-violet-100" : isDark ? "text-slate-300" : "text-slate-600"}`}><CheckCircle size={14} className={p.highlight ? "text-violet-200 flex-shrink-0" : "text-violet-500 flex-shrink-0"}/>{f}</li>))}
              </ul>
              <button onClick={onGetStarted} className={`w-full py-3 rounded-xl text-sm font-semibold transition active:scale-95 ${p.highlight ? "bg-white text-violet-600 hover:bg-violet-50" : "bg-violet-600 text-white hover:bg-violet-700"}`}>{p.cta}</button>
            </div>
          ))}
        </div>
        <div className="max-w-2xl mx-auto">
          <h2 className="text-2xl font-black mb-6 text-center">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {faqs.map(f => (
              <div key={f.q} className={`rounded-xl p-5 border ${isDark ? "bg-slate-800 border-slate-700" : "bg-slate-50 border-slate-100"}`}>
                <p className="font-semibold mb-2">{f.q}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="text-center mt-14 py-10 border-t border-slate-100 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400 text-sm">Questions? Email us at <a href="mailto:hello@clubsphere.in" className="text-violet-600 dark:text-violet-400 font-medium">hello@clubsphere.in</a></p>
        </div>
      </div>
    </div>
  );
}

function PrivacyPage({ onBack }) {
  const { isDark } = useTheme();
  const sections = [
    { title: "1. Information We Collect", content: "We collect information you provide directly to us when you register for an account, such as your name, enrollment number, college email address, and phone number. We also collect information about your use of the platform, including events you register for, clubs you follow, and actions you take within the app." },
    { title: "2. How We Use Your Information", content: "We use the information we collect to provide, maintain, and improve ClubSphere; to process event registrations and send confirmation tickets; to send notifications about events and announcements from clubs you follow; and to generate participation certificates. We do not sell your personal information to third parties." },
    { title: "3. Data Sharing", content: "Your information may be shared with your university administration for the purpose of verifying enrollment and managing club activities. Club admins can see registration details (name and enrollment number) of students who register for their events. Faculty coordinators can view approved event registrations." },
    { title: "4. Data Retention", content: "We retain your account information for as long as your account is active or as needed to provide services. Event registration data is retained for one academic year after the event. You may request deletion of your account and associated data by contacting support." },
    { title: "5. Security", content: "We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. Authentication is handled via OTP (one-time password) to your registered email or phone, eliminating the need for passwords." },
    { title: "6. Your Rights", content: "You have the right to access, correct, or delete your personal information. You may also object to or restrict certain processing of your data. To exercise these rights, contact your university's ClubSphere administrator or email us at privacy@clubsphere.in." },
    { title: "7. Cookies", content: "We use minimal cookies for authentication session management and your theme preference (light/dark mode). We do not use tracking cookies or third-party advertising cookies." },
    { title: "8. Changes to This Policy", content: "We may update this Privacy Policy from time to time. We will notify you of any significant changes by posting the new policy on this page with an updated effective date. Continued use of ClubSphere after changes constitutes acceptance of the new policy." },
    { title: "9. Contact Us", content: "If you have any questions about this Privacy Policy, please contact us at privacy@clubsphere.in or write to ClubSphere, Gurgaon, Haryana, India." },
  ];
  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950 text-white" : "bg-white text-slate-900"}`}>
      <div className="max-w-3xl mx-auto px-4 py-8">
        <button onClick={onBack} className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-violet-600 transition mb-8"><ArrowRight size={14} className="rotate-180"/>Back</button>
        <div className="mb-8">
          <h1 className="text-3xl font-black mb-2">Privacy Policy</h1>
          <p className="text-slate-400 text-sm">Effective date: January 1, 2025</p>
        </div>
        <p className={`text-sm leading-relaxed mb-8 p-4 rounded-xl border ${isDark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-violet-50 border-violet-100 text-slate-600"}`}>
          ClubSphere is committed to protecting your privacy. This policy explains what information we collect, how we use it, and your rights regarding your personal data.
        </p>
        <div className="space-y-8">
          {sections.map(s => (
            <div key={s.title}>
              <h2 className="font-bold text-base mb-2">{s.title}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{s.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TermsPage({ onBack }) {
  const { isDark } = useTheme();
  const sections = [
    { title: "1. Acceptance of Terms", content: "By accessing or using ClubSphere, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree to these terms, please do not use the platform. These terms apply to all users, including students, club administrators, and faculty coordinators." },
    { title: "2. Eligibility", content: "ClubSphere is intended for use by enrolled students, faculty members, and authorized club administrators at participating universities. You must be at least 13 years of age to use this service. By using ClubSphere, you represent that you meet these requirements." },
    { title: "3. User Accounts", content: "You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You agree to notify us immediately of any unauthorized use of your account. We reserve the right to suspend or terminate accounts that violate these terms." },
    { title: "4. Acceptable Use", content: "You agree not to use ClubSphere to: post false or misleading information about events; harass, intimidate, or harm other users; attempt to gain unauthorized access to other accounts; use the platform for commercial purposes not approved by your university; or violate any applicable laws or regulations." },
    { title: "5. Club Events", content: "Club administrators are responsible for the accuracy of event information they post. By registering for an event, you agree to the specific terms set by the organizing club. ClubSphere is not responsible for the conduct of events or the accuracy of club-provided information." },
    { title: "6. Payments", content: "For paid events, payment processing is handled by third-party payment providers (Razorpay). ClubSphere is not responsible for payment disputes. Refund policies for paid events are set by the organizing club and university, not by ClubSphere." },
    { title: "7. Intellectual Property", content: "The ClubSphere platform, including its design, features, and content created by us, is owned by ClubSphere and protected by applicable intellectual property laws. Content created by users (event descriptions, announcements) remains the property of the respective users and clubs." },
    { title: "8. Limitation of Liability", content: "ClubSphere is provided 'as is' without warranties of any kind. We are not liable for any indirect, incidental, or consequential damages arising from your use of the platform, including but not limited to loss of data or inability to attend events." },
    { title: "9. Changes to Terms", content: "We reserve the right to modify these Terms at any time. We will provide notice of significant changes via the platform. Your continued use of ClubSphere after changes constitutes acceptance of the revised terms." },
    { title: "10. Governing Law", content: "These Terms are governed by the laws of India. Any disputes arising from these Terms or your use of ClubSphere shall be subject to the exclusive jurisdiction of the courts in Gurgaon, Haryana, India." },
  ];
  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950 text-white" : "bg-white text-slate-900"}`}>
      <div className="max-w-3xl mx-auto px-4 py-8">
        <button onClick={onBack} className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-violet-600 transition mb-8"><ArrowRight size={14} className="rotate-180"/>Back</button>
        <div className="mb-8">
          <h1 className="text-3xl font-black mb-2">Terms of Service</h1>
          <p className="text-slate-400 text-sm">Effective date: January 1, 2025</p>
        </div>
        <p className={`text-sm leading-relaxed mb-8 p-4 rounded-xl border ${isDark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-violet-50 border-violet-100 text-slate-600"}`}>
          Please read these Terms of Service carefully before using ClubSphere. These terms constitute a legally binding agreement between you and ClubSphere.
        </p>
        <div className="space-y-8">
          {sections.map(s => (
            <div key={s.title}>
              <h2 className="font-bold text-base mb-2">{s.title}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{s.content}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 pt-6 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-400">
          For questions about these Terms, contact legal@clubsphere.in
        </div>
      </div>
    </div>
  );
}

function OnboardingFlow({ role, onDone }) {
  const [step, setStep] = useState(0);
  const { isDark } = useTheme();
  const { add } = useToast();
  const steps = {
    student: [
      { title: "Welcome to ClubSphere! 🎉", desc: "You're now connected to your university's club ecosystem. Here's a quick tour.", emoji: "🏛️", action: "Next →" },
      { title: "Explore clubs", desc: "Browse all clubs in your university. Filter by category or level. Hit Follow to stay updated.", emoji: "🔍", action: "Next →" },
      { title: "Register for events", desc: "Tap any event to see details — date, venue, price. Register in one tap and get a QR ticket instantly.", emoji: "🎫", action: "Next →" },
      { title: "You're all set!", desc: "Your dashboard is ready. Check Upcoming Events to see what's on.", emoji: "✅", action: "Enter ClubSphere →" },
    ],
    club: [
      { title: "Welcome, Club Admin! 🏆", desc: "You're set up as an admin for your club. Let's get your first event live.", emoji: "🚀", action: "Next →" },
      { title: "Create your first event", desc: "Go to All Events → New Event. Fill in the details, set a price (or keep it free), and publish.", emoji: "📅", action: "Next →" },
      { title: "Manage registrations", desc: "Students register automatically — no approvals needed. Check Applications to see who's coming.", emoji: "👥", action: "Next →" },
      { title: "You're ready!", desc: "Post an announcement to welcome your followers. Your dashboard awaits.", emoji: "✅", action: "Enter ClubSphere →" },
    ],
    faculty: [
      { title: "Welcome, Dr. Coordinator! 🎯", desc: "You've been set up as a Faculty Coordinator for your assigned club.", emoji: "🏛️", action: "Next →" },
      { title: "Review pending events", desc: "Clubs submit events for your approval. Check your Dashboard → Pending Approvals to review.", emoji: "✔️", action: "Next →" },
      { title: "Track everything", desc: "The Audit Trail page logs every approval decision with timestamp. Nothing gets missed.", emoji: "📋", action: "Next →" },
      { title: "You're ready!", desc: "Your oversight dashboard is set up. All pending events will appear here.", emoji: "✅", action: "Enter ClubSphere →" },
    ],
    techAdmin: [
      { title: "Welcome, Tech Admin! 🛡️", desc: "You have platform-level access to manage all universities, users, and settings.", emoji: "🖥️", action: "Next →" },
      { title: "Add universities", desc: "Go to Universities → Add University to onboard a new institution. They're live instantly.", emoji: "🏫", action: "Next →" },
      { title: "Manage users", desc: "User Management lets you search, filter by role, and suspend/restore any account across the platform.", emoji: "👤", action: "Next →" },
      { title: "Platform is live!", desc: "Monitor analytics, configure system settings, and keep the platform running smoothly.", emoji: "✅", action: "Enter ClubSphere →" },
    ],
  };
  const roleSteps = steps[role] || steps.student;
  const current = roleSteps[step];
  const isLast = step === roleSteps.length - 1;

  return (
    <div className={`min-h-screen flex items-center justify-center p-6 ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className={`w-full max-w-sm rounded-2xl border shadow-xl overflow-hidden ${isDark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}>
        {/* Progress */}
        <div className="flex gap-1 p-4 pb-0">
          {roleSteps.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i <= step ? "bg-violet-600" : isDark ? "bg-slate-700" : "bg-slate-100"}`}/>
          ))}
        </div>
        <div className="p-8 text-center">
          <div className="text-6xl mb-6">{current.emoji}</div>
          <h2 className={`text-xl font-bold mb-3 ${isDark ? "text-white" : "text-slate-900"}`}>{current.title}</h2>
          <p className={`text-sm leading-relaxed mb-8 ${isDark ? "text-slate-400" : "text-slate-500"}`}>{current.desc}</p>
          <button onClick={() => { if (isLast) { add("Welcome to ClubSphere! 🎉"); onDone(); } else setStep(s => s + 1); }}
            className="w-full bg-violet-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-violet-700 active:scale-95 transition">
            {current.action}
          </button>
          {!isLast && (
            <button onClick={() => { add("Welcome to ClubSphere! 🎉"); onDone(); }} className={`mt-3 text-sm ${isDark ? "text-slate-500" : "text-slate-400"} hover:text-slate-600 transition`}>
              Skip intro
            </button>
          )}
        </div>
        <div className={`px-8 pb-6 text-center text-xs ${isDark ? "text-slate-600" : "text-slate-300"}`}>
          Step {step + 1} of {roleSteps.length}
        </div>
      </div>
    </div>
  );
}
