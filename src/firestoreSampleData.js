// Safe Firestore reset logic for SmartTutor
export const resetDemoData = async () => {
  try {
    const { collection, addDoc, deleteDoc, getDocs } = await import("firebase/firestore");
    const { db } = await import("./firebase.js");

    const sampleWaitlist = [
      { name: "Jane Doe", email: "jane.doe@email.com", timestamp: new Date() },
      { name: "John Smith", email: "john.smith@email.com", timestamp: new Date() },
      { name: "Ada Okafor", email: "ada.okafor@email.com", timestamp: new Date() }
    ];

    const sampleUsers = [
      { uid: "uid123", name: "Jane Doe", email: "jane.doe@email.com", firstVisit: new Date() },
      { uid: "uid456", name: "John Smith", email: "john.smith@email.com", firstVisit: new Date() },
      { uid: "uid789", name: "Ada Okafor", email: "ada.okafor@email.com", firstVisit: new Date() }
    ];

    // Clear waitlist
    const waitlistSnap = await getDocs(collection(db, "waitlist"));
    for (const doc of waitlistSnap.docs) {
      await deleteDoc(doc.ref);
    }

    // Clear users
    const usersSnap = await getDocs(collection(db, "users"));
    for (const doc of usersSnap.docs) {
      await deleteDoc(doc.ref);
    }

    // Add sample waitlist
    for (let entry of sampleWaitlist) {
      await addDoc(collection(db, "waitlist"), entry);
    }

    // Add sample users
    for (let entry of sampleUsers) {
      await addDoc(collection(db, "users"), entry);
    }

    alert("✅ Demo data has been reset successfully.");
  } catch (error) {
    console.error("Error resetting demo data:", error);
    alert("❌ Failed to reset demo data. Firestore may not be configured locally.");
  }
};
