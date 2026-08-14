import { firebaseAuth, googleProvider } from "@/lib/firebase";
import { signInWithPopup, signOut } from "firebase/auth";

const STORAGE_PREFIX = "medixflow_";
const AUTH_TOKEN_KEY = `${STORAGE_PREFIX}access_token`;
const USER_KEY = `${STORAGE_PREFIX}current_user`;

const ENTITY_NAMES = [
    "Appointment", "AuditLog", "Branch", "Clinic", "Doctor", "DoctorSchedule",
    "Employee", "Invoice", "MedicalCenter", "Medicine", "Notification",
    "Patient", "Prescription", "QueueEntry", "SiteSettings", "SupportTicket",
    "SystemAlert", "User",
];

const now = () => new Date().toISOString();
const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const read = (key, fallback) => {
    try {
        const value = localStorage.getItem(key);
        return value == null ? fallback : JSON.parse(value);
    } catch {
        return fallback;
    }
};

const write = (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
    return value;
};

const entityKey = (name) => `${STORAGE_PREFIX}entity_${name}`;

const listEntity = (name, sort = "-created_date", limit = 100) => {
    let rows = read(entityKey(name), []);
    if (!Array.isArray(rows)) rows = [];
    const field = String(sort || "").replace(/^-/, "");
    const descending = String(sort || "").startsWith("-");
    if (field) {
        rows.sort((a, b) => {
            const av = a?.[field] ?? "";
            const bv = b?.[field] ?? "";
            const result = av > bv ? 1 : av < bv ? -1 : 0;
            return descending ? -result : result;
        });
    }
    return rows.slice(0, Number(limit) || 100);
};

const saveEntity = (name, rows) => write(entityKey(name), rows);

const makeEntity = (name) => ({
    async list(sort = "-created_date", limit = 100) {
        return listEntity(name, sort, limit);
    },
    async filter(criteria = {}, sort = "-created_date", limit = 100) {
        const rows = listEntity(name, sort, Number.MAX_SAFE_INTEGER);
        const filtered = rows.filter((row) =>
            Object.entries(criteria || {}).every(([key, value]) => row?.[key] === value)
        );
        return filtered.slice(0, Number(limit) || 100);
    },
    async create(data = {}) {
        const row = { ...data, id: data.id || id(), created_date: data.created_date || now(), updated_date: now() };
        const rows = read(entityKey(name), []);
        rows.push(row);
        saveEntity(name, rows);
        return row;
    },
    async update(recordId, patch = {}) {
        const rows = read(entityKey(name), []);
        const index = rows.findIndex((row) => row.id === recordId);
        if (index === -1) throw new Error(`${name} record not found`);
        rows[index] = { ...rows[index], ...patch, updated_date: now() };
        saveEntity(name, rows);
        return rows[index];
    },
    async delete(recordId) {
        const rows = read(entityKey(name), []);
        saveEntity(name, rows.filter((row) => row.id !== recordId));
        return { id: recordId };
    },
});

const entities = Object.fromEntries(ENTITY_NAMES.map((name) => [name, makeEntity(name)]));

const auth = {
    async me() {
        const user = read(USER_KEY, null);
        if (!user) {
            const error = new Error("Authentication required");
            error.status = 401;
            throw error;
        }
        return user;
    },
    async isAuthenticated() {
        return Boolean(read(AUTH_TOKEN_KEY, null) && read(USER_KEY, null));
    },
    async loginViaEmailPassword(email, password) {
        const users = read(entityKey("User"), []);
        const user = users.find((item) => item.email?.toLowerCase() === email.toLowerCase());
        if (!user || user.password !== password) throw new Error("Invalid email or password");
        const token = id();
        write(AUTH_TOKEN_KEY, token);
        write(USER_KEY, user);
        return { access_token: token, user };
    },
    async register({ email, password }) {
        const users = read(entityKey("User"), []);
        if (users.some((item) => item.email?.toLowerCase() === email.toLowerCase())) {
            throw new Error("An account with this email already exists");
        }
        const user = {
            id: id(), email, password, role: "patient", center_role: "patient",
            created_date: now(), updated_date: now(), email_verified: false,
        };
        users.push(user);
        saveEntity("User", users);
        write(`${STORAGE_PREFIX}pending_otp_${email.toLowerCase()}`, "123456");
        return { ok: true };
    },
    async verifyOtp({ email, otpCode }) {
        const expected = read(`${STORAGE_PREFIX}pending_otp_${email.toLowerCase()}`, null);
        if (String(otpCode) !== String(expected || "123456")) throw new Error("Invalid verification code");
        const users = read(entityKey("User"), []);
        const index = users.findIndex((item) => item.email?.toLowerCase() === email.toLowerCase());
        if (index < 0) throw new Error("Account not found");
        users[index] = { ...users[index], email_verified: true, updated_date: now() };
        saveEntity("User", users);
        const token = id();
        write(AUTH_TOKEN_KEY, token);
        write(USER_KEY, users[index]);
        return { access_token: token, user: users[index] };
    },
    setToken(token) { write(AUTH_TOKEN_KEY, token); },
    async updateMe(patch = {}) {
        const current = await auth.me();
        const users = read(entityKey("User"), []);
        const index = users.findIndex((item) => item.id === current.id);
        if (index < 0) throw new Error("User not found");
        users[index] = { ...users[index], ...patch, updated_date: now() };
        saveEntity("User", users);
        write(USER_KEY, users[index]);
        return users[index];
    },
    logout() {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        void signOut(firebaseAuth).catch(() => {});
    },
    redirectToLogin() {
        window.location.href = "/login";
    },
    async loginWithProvider(provider = "google") {
        if (provider !== "google") throw new Error("Only Google sign-in is configured.");

        const result = await signInWithPopup(firebaseAuth, googleProvider);
        const firebaseUser = result.user;
        const email = (firebaseUser.email || "").trim().toLowerCase();
        if (!email) throw new Error("Google account did not provide an email address.");

        const users = read(entityKey("User"), []);
        const existingIndex = users.findIndex((item) => item.email?.toLowerCase() === email);
        const existing = existingIndex >= 0 ? users[existingIndex] : null;
        const user = {
            ...(existing || {}),
            id: existing?.id || firebaseUser.uid || id(),
            email: firebaseUser.email,
            full_name: existing?.full_name || firebaseUser.displayName || firebaseUser.email.split("@")[0],
            avatar_url: existing?.avatar_url || firebaseUser.photoURL || "",
            role: existing?.role || "patient",
            center_role: existing?.center_role || "patient",
            email_verified: true,
            auth_provider: "google",
            firebase_uid: firebaseUser.uid,
            created_date: existing?.created_date || now(),
            updated_date: now(),
        };

        if (existingIndex >= 0) users[existingIndex] = user;
        else users.push(user);
        saveEntity("User", users);

        const token = await firebaseUser.getIdToken();
        write(AUTH_TOKEN_KEY, token);
        write(USER_KEY, user);
        return { access_token: token, user };
    },
    async resendOtp(email) {
        write(`${STORAGE_PREFIX}pending_otp_${email.toLowerCase()}`, "123456");
        return { ok: true };
    },
    async resetPasswordRequest() {
        return { ok: true };
    },
    async resetPassword({ resetToken, newPassword }) {
        if (!resetToken) throw new Error("Invalid reset token");
        const users = read(entityKey("User"), []);
        const current = read(USER_KEY, null);
        const email = current?.email;
        if (!email) throw new Error("Password reset is only available for a signed-in local account.");
        const index = users.findIndex((item) => item.email === email);
        if (index >= 0) {
            users[index] = { ...users[index], password: newPassword, updated_date: now() };
            saveEntity("User", users);
        }
        return { ok: true };
    },
};

const integrations = {
    Core: {
        async UploadFile({ file }) {
            if (!file) throw new Error("No file supplied");
            const dataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            return { file_url: dataUrl };
        },
    },
};

const users = {
    async inviteUser(email) {
        return entities.User.create({ email, role: "user", invited: true });
    },
};

export const apiClient = { entities, auth, integrations, users };
