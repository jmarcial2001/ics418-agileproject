import { auth, db } from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    ref,
    get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

document.documentElement.style.visibility = "hidden";

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.replace("login.html");
        return;
    }

    try {
        const snapshot = await get(
            ref(db, "admins/" + user.uid)
        );

        if (snapshot.val() !== true) {
            await signOut(auth);
            window.location.replace("login.html");
            return;
        }

        document.documentElement.style.visibility = "visible";

        const logoutButton = document.createElement("button");

        logoutButton.textContent = "Log Out";

        logoutButton.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #a32638;
            color: white;
            border: none;
            border-radius: 8px;
            padding: 12px 20px;
            font-size: 14px;
            cursor: pointer;
            z-index: 9999;
        `;

        logoutButton.addEventListener("click", async () => {
            try {
                await signOut(auth);
                window.location.replace("login.html");
            } catch (error) {
                alert("Unable to log out. Please try again.");
            }
        });

        document.body.appendChild(logoutButton);

    } catch (error) {
        console.error("Authorization failed:", error);
        window.location.replace("login.html");
    }
});