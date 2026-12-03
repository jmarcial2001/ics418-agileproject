import { db } from "./firebase-config.js";

import {
    ref,
    get,
    set,
    onValue
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const collections = [
    "events",
    "announcements",
    "rooms",
    "programs",
    "jobs"
];

function collectionRef(collection) {
    if (!collections.includes(collection)) {
        throw new Error("Invalid collection");
    }

    return ref(db, "kiosk/" + collection);
}

function readItems(snapshot, defaults = []) {
    if (!snapshot.exists()) {
        return defaults;
    }

    const data = snapshot.val();

    if (data.initialized !== true) {
        return defaults;
    }

    return data.items
        ? Object.values(data.items)
        : [];
}

// Retrieve information from Firebase
export async function loadData(collection, defaults = []) {
    const snapshot = await get(collectionRef(collection));

    return readItems(snapshot, defaults);
}

// Save information to Firebase
export async function saveData(collection, items) {
    if (!Array.isArray(items)) {
        throw new Error("Invalid data format");
    }

    await set(collectionRef(collection), {
        initialized: true,
        items: items
    });
}

// Listen for live updates
export function watchData(
    collection,
    callback,
    defaults = [],
    onError = console.error
) {
    return onValue(
        collectionRef(collection),
        snapshot => {
            callback(readItems(snapshot, defaults));
        },
        onError
    );
}