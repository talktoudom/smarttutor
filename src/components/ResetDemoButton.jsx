import React, { useState } from "react";
import Modal from "./Modal.jsx";

export default function ResetDemoButton() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleReset = async () => {
    try {
      // Dynamically load Firestore logic only when needed
      const { resetDemoData } = await import("../firestoreSampleData.js");
      await resetDemoData();
    } catch (error) {
      console.error("Reset demo data failed:", error);
      alert("❌ Demo data reset failed (Firestore may not be configured locally).");
    }
  };

  return (
    <div className="relative group">
      <button
        onClick={() => setIsModalOpen(true)}
        className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
      >
        🔒 Reset Demo Data
      </button>

      {/* Tooltip */}
      <div className="absolute bottom-full mb-2 hidden group-hover:block bg-blue-600 text-white text-xs px-2 py-1 rounded shadow-lg transform transition-all duration-150 ease-out opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100">
        Admin Only
      </div>

      {/* Modal Confirmation */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={() => {
          setIsModalOpen(false);
          handleReset();
        }}
        title="Confirm Reset Demo Data"
        message="This will delete all current demo entries and replace them with sample data. Are you sure you want to continue?"
      />
    </div>
  );
}

