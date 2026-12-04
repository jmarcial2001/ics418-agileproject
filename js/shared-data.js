import { db } from "./firebase-config.js";

import {
    ref,
    get,
    runTransaction,
    onValue
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const collections = [
    "events",
    "announcements",
    "rooms",
    "programs",
    "jobs",
    "classes"
];

const loadedVersions = new Map();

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

    loadedVersions.set(
        collection,
        snapshot.val()?.revision ?? 0
    );

    return readItems(snapshot, defaults);
}

// Save information to Firebase

export async function saveData(collection, items) {
    if (!Array.isArray(items)) {
        throw new Error("Invalid data format");
    }

    if (!loadedVersions.has(collection)) {
        throw new Error("Please load the information first.");
    }

    const expectedVersion = loadedVersions.get(collection);
    const target = collectionRef(collection);

    const latest = await get(target);
    const latestVersion = latest.val()?.revision ?? 0;

    if (latestVersion !== expectedVersion) {
        alert(
            "Another administrator updated this information. " +
            "Please refresh the page before making changes."
        );
        throw new Error("Conflicting administrator changes");
    }

    const result = await runTransaction(target, current => {
        if (current === null && expectedVersion !== 0) {
            return null;
        }

        const currentVersion = current?.revision ?? 0;

        if (currentVersion !== expectedVersion) {
            return undefined;
        }

        return {
            initialized: true,
            revision: expectedVersion + 1,
            items: items
        };
    }, { applyLocally: false });

    if (!result.committed) {
        alert(
            "Another administrator made changes. " +
            "Please refresh the page and try again."
        );
        throw new Error("Save conflict");
    }

    loadedVersions.set(
        collection,
        result.snapshot.val().revision
    );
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