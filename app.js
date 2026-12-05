
import { initializeApp } from
    "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut,
    updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    getDocs,
    doc,
    updateDoc,
    deleteDoc,
    arrayUnion,
    arrayRemove
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


/* FIREBASE CONFIGURATION */

const firebaseConfig = {
    apiKey: "AIzaSyCURMAi62IAM3sOnELjkxZXOcPq2lNxHec",
    authDomain: "habitflow-ac6f1.firebaseapp.com",
    projectId: "habitflow-ac6f1",
    storageBucket: "habitflow-ac6f1.firebasestorage.app",
    messagingSenderId: "41360592035",
    appId: "1:41360592035:web:8a1ab38fd325ba1b9c8316",
    measurementId: "G-90RK8Y4PN2"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);


/* HTML ELEMENTS */

const authSection = document.getElementById("authSection");
const dashboard = document.getElementById("dashboard");

const registerForm = document.getElementById("registerForm");
const loginForm = document.getElementById("loginForm");

const authMessage = document.getElementById("authMessage");
const habitMessage = document.getElementById("habitMessage");

const habitInput = document.getElementById("habitInput");
const habitList = document.getElementById("habitList");

const habitForm = document.getElementById("habitForm");

let currentUser = null;
let habits = [];


/* DATE HELPERS */

function getToday() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getYesterday() {
    const date = new Date();
    date.setDate(date.getDate() - 1);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function showMessage(element, message) {
    element.textContent = message;
}


/* AUTHENTICATION: REGISTER */

document.getElementById("registerBtn").addEventListener("click", async () => {

    const name = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;

    if (!name || !email || !password) {
        showMessage(authMessage, "Please fill in all fields.");
        return;
    }

    if (password.length < 6) {
        showMessage(authMessage, "Password must contain at least 6 characters.");
        return;
    }

    const button = document.getElementById("registerBtn");
    button.disabled = true;
    showMessage(authMessage, "Creating your account...");

    try {
        const result = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        await updateProfile(result.user, {
            displayName: name
        });

        showMessage(authMessage, "Account created successfully!");

    } catch (error) {
        showMessage(authMessage, getAuthError(error.code));
    } finally {
        button.disabled = false;
    }
});


/* AUTHENTICATION: LOGIN */

document.getElementById("loginBtn").addEventListener("click", async () => {

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
        showMessage(authMessage, "Enter your email and password.");
        return;
    }

    const button = document.getElementById("loginBtn");
    button.disabled = true;
    showMessage(authMessage, "Logging in...");

    try {
        await signInWithEmailAndPassword(auth, email, password);
        showMessage(authMessage, "Login successful!");

    } catch (error) {
        showMessage(authMessage, getAuthError(error.code));
    } finally {
        button.disabled = false;
    }
});


/* AUTHENTICATION: SWITCH FORMS */

document.getElementById("showLogin").addEventListener("click", (event) => {
    event.preventDefault();

    registerForm.hidden = true;
    loginForm.hidden = false;
    showMessage(authMessage, "");
});

document.getElementById("showRegister").addEventListener("click", (event) => {
    event.preventDefault();

    loginForm.hidden = true;
    registerForm.hidden = false;
    showMessage(authMessage, "");
});


/* AUTHENTICATION: LOGOUT */

document.getElementById("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
});


/* AUTHENTICATION: ERROR MESSAGES */

function getAuthError(code) {
    const messages = {
        "auth/email-already-in-use": "This email is already registered.",
        "auth/invalid-email": "Please enter a valid email address.",
        "auth/weak-password": "Choose a stronger password.",
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/network-request-failed": "Check your internet connection.",
        "auth/too-many-requests": "Too many attempts. Try again later.",
        "auth/operation-not-allowed": "Email/password login is not enabled."
    };

    return messages[code] || "Something went wrong. Please try again.";
}


/* FIRESTORE COLLECTION */

function getHabitCollection() {
    return collection(db, "users", currentUser.uid, "habits");
}


/* LOAD HABITS */

async function loadHabits() {

    if (!currentUser) return;

    habitList.textContent = "Loading habits...";

    try {
        const snapshot = await getDocs(getHabitCollection());

        habits = snapshot.docs.map(document => ({
            id: document.id,
            ...document.data()
        }));

        habits.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

        renderHabits();

    } catch (error) {
        console.error(error);
        habitList.textContent = "Could not load habits. Please refresh.";
    }
}


/* ADD HABIT */

habitForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const name = habitInput.value.trim();

    if (!name) {
        showMessage(habitMessage, "Enter a habit name.");
        return;
    }

    if (name.length > 80) {
        showMessage(habitMessage, "Habit name is too long.");
        return;
    }

    try {
        await addDoc(getHabitCollection(), {
            name: name,
            completedDates: [],
            createdAt: Date.now()
        });

        habitInput.value = "";
        showMessage(habitMessage, "Habit added successfully!");

        await loadHabits();

    } catch (error) {
        console.error(error);
        showMessage(habitMessage, "Could not add habit. Try again.");
    }
});


/* MARK HABIT COMPLETE OR UNDO */

async function toggleHabit(id) {

    const habit = habits.find(item => item.id === id);

    if (!habit) return;

    const today = getToday();
    const completedDates = habit.completedDates || [];

    const habitReference = doc(
        db,
        "users",
        currentUser.uid,
        "habits",
        id
    );

    try {
        if (completedDates.includes(today)) {

            await updateDoc(habitReference, {
                completedDates: arrayRemove(today)
            });

        } else {

            await updateDoc(habitReference, {
                completedDates: arrayUnion(today)
            });

        }

        await loadHabits();

    } catch (error) {
        console.error(error);
        showMessage(habitMessage, "Could not update habit.");
    }
}


/* EDIT HABIT */

async function editHabit(id) {

    const habit = habits.find(item => item.id === id);

    if (!habit) return;

    const newName = prompt("Edit your habit:", habit.name);

    if (newName === null) return;

    const cleanedName = newName.trim();

    if (!cleanedName) {
        alert("Habit name cannot be empty.");
        return;
    }

    if (cleanedName.length > 80) {
        alert("Habit name must be 80 characters or fewer.");
        return;
    }

    try {
        await updateDoc(
            doc(db, "users", currentUser.uid, "habits", id),
            { name: cleanedName }
        );

        await loadHabits();

    } catch (error) {
        console.error(error);
        showMessage(habitMessage, "Could not edit habit.");
    }
}


/* DELETE HABIT */

async function removeHabit(id) {

    const confirmed = confirm("Are you sure you want to delete this habit?");

    if (!confirmed) return;

    try {
        await deleteDoc(
            doc(db, "users", currentUser.uid, "habits", id)
        );

        await loadHabits();

    } catch (error) {
        console.error(error);
        showMessage(habitMessage, "Could not delete habit.");
    }
}


/* CALCULATE STREAK */

function calculateStreak(completedDates = []) {

    const dates = new Set(completedDates);
    let currentDate = new Date();

    if (!dates.has(getToday())) {
        currentDate.setDate(currentDate.getDate() - 1);
    }

    let streak = 0;

    while (true) {
        const year = currentDate.getFullYear();
        const month = String(currentDate.getMonth() + 1).padStart(2, "0");
        const day = String(currentDate.getDate()).padStart(2, "0");

        const dateString = `${year}-${month}-${day}`;

        if (!dates.has(dateString)) break;

        streak++;

        currentDate.setDate(currentDate.getDate() - 1);
    }

    return streak;
}


/* DISPLAY HABITS */

function renderHabits() {

    habitList.replaceChildren();

    const today = getToday();

    if (habits.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";
        empty.textContent = "No habits yet. Add your first habit above!";
        habitList.appendChild(empty);
    }

    let completedCount = 0;
    let highestStreak = 0;

    habits.forEach(habit => {

        const completedDates = habit.completedDates || [];
        const isCompleted = completedDates.includes(today);

        if (isCompleted) completedCount++;

        highestStreak = Math.max(
            highestStreak,
            calculateStreak(completedDates)
        );

        const item = document.createElement("div");
        item.className = "habit-item";

        if (isCompleted) {
            item.classList.add("completed");
        }

        const name = document.createElement("span");
        name.className = "habit-name";
        name.textContent = habit.name;

        const actions = document.createElement("div");
        actions.className = "habit-actions";

        const completeButton = document.createElement("button");
        completeButton.className = isCompleted ? "undo-btn" : "done-btn";
        completeButton.textContent = isCompleted ? "Undo" : "Mark Done";

        completeButton.addEventListener("click", () => {
            toggleHabit(habit.id);
        });

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => {
            editHabit(habit.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => {
            removeHabit(habit.id);
        });

        actions.append(
            completeButton,
            editButton,
            deleteButton
        );

        item.append(name, actions);
        habitList.appendChild(item);
    });

    updateStatistics(completedCount, highestStreak);
}


/* UPDATE DASHBOARD STATISTICS */

function updateStatistics(completedCount, highestStreak) {

    const total = habits.length;
    const pending = total - completedCount;

    const percentage = total === 0
        ? 0
        : Math.round((completedCount / total) * 100);

    document.getElementById("totalHabits").textContent = total;

    document.getElementById("completedHabits").textContent =
        completedCount;

    document.getElementById("pendingHabits").textContent = pending;

    document.getElementById("bestStreak").textContent = highestStreak;

    document.getElementById("progressText").textContent =
        `${percentage}%`;

    document.getElementById("progressBar").style.width =
        `${percentage}%`;
}


/* DATE AND USER DETAILS */

function updateDashboardHeader() {

    const name = currentUser.displayName || "User";

    document.getElementById("welcomeUser").textContent =
        `Hello, ${name} 👋`;

    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        });
}


/* DAILY REMINDER */

const reminderTimeInput = document.getElementById("reminderTime");

const reminderKey = () => `habitflow-reminder-${currentUser.uid}`;

function loadReminder() {
    reminderTimeInput.value =
        localStorage.getItem(reminderKey()) || "20:00";
}

document.getElementById("saveReminderBtn").addEventListener(
    "click",
    async () => {

        const time = reminderTimeInput.value;

        if (!time) {
            showMessage(
                document.getElementById("reminderMessage"),
                "Choose a reminder time."
            );
            return;
        }

        if (!("Notification" in window)) {
            showMessage(
                document.getElementById("reminderMessage"),
                "Notifications are not supported by this browser."
            );
            return;
        }

        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
            showMessage(
                document.getElementById("reminderMessage"),
                "Please allow notifications in your browser settings."
            );
            return;
        }

        localStorage.setItem(reminderKey(), time);

        showMessage(
            document.getElementById("reminderMessage"),
            `Reminder saved for ${time}. Keep HabitFlow open to receive it.`
        );
    }
);


/* CHECK REMINDER EVERY MINUTE */

let lastReminderDate = "";

setInterval(() => {

    if (!currentUser) return;

    const savedTime = localStorage.getItem(reminderKey());

    if (!savedTime || Notification.permission !== "granted") return;

    const now = new Date();

    const currentTime =
        `${String(now.getHours()).padStart(2, "0")}:` +
        `${String(now.getMinutes()).padStart(2, "0")}`;

    const today = getToday();

    if (currentTime === savedTime && lastReminderDate !== today) {

        new Notification("HabitFlow ✨", {
            body: "Time to complete your daily habits!"
        });

        lastReminderDate = today;
    }

}, 30000);


/* AUTHENTICATION STATE */

onAuthStateChanged(auth, async (user) => {

    currentUser = user;

    if (user) {

        authSection.hidden = true;
        dashboard.hidden = false;

        updateDashboardHeader();
        loadReminder();

        await loadHabits();

    } else {

        authSection.hidden = false;
        dashboard.hidden = true;

        habits = [];

        registerForm.hidden = false;
        loginForm.hidden = true;

        document.getElementById("registerName").value = "";
        document.getElementById("registerEmail").value = "";
        document.getElementById("registerPassword").value = "";

        document.getElementById("loginEmail").value = "";
        document.getElementById("loginPassword").value = "";

        showMessage(authMessage, "");
    }
});
