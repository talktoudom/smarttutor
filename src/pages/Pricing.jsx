import React from "react";

const PAYSTACK_URLS = {
  Student: "https://paystack.shop/pay/smarttutor-student",
  Parent:  "https://paystack.shop/pay/smarttutor-parent",
  School:  "https://paystack.shop/pay/smarttutor-school",
};

export default function Pricing({ setActivePage }) {
  const plans = [
    {
      name: "Student",
      price: "₦2,000/month",
      description: "Perfect for individual learners preparing for exams.",
      features: [
        "Access to all past questions",
        "AI-assisted study help",
        "Personalized study plan",
        "Progress tracking dashboard",
      ],
      color: "bg-blue-500",
      payUrl: PAYSTACK_URLS.Student,
    },
    {
      name: "Parent",
      price: "₦5,000/month",
      description: "Track and support your child's learning journey.",
      features: [
        "Monitor multiple students' progress",
        "Access to student performance reports",
        "AI recommendations for improvement",
        "Custom study plans for each child",
      ],
      color: "bg-green-500",
      payUrl: PAYSTACK_URLS.Parent,
    },
    {
      name: "School",
      price: "₦20,000/month",
      description: "Best for schools to manage and support students.",
      features: [
        "Manage multiple student accounts",
        "Bulk past question uploads",
        "School-wide performance analytics",
        "Custom AI support for teachers",
      ],
      color: "bg-purple-500",
      payUrl: PAYSTACK_URLS.School,
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 p-8">
      <h1 className="text-4xl font-bold text-center mb-4">SmartTutor Pricing</h1>
      <p className="text-center mb-12 text-lg">
        Choose the plan that best fits your learning needs.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className="border rounded-lg shadow-lg bg-white dark:bg-gray-800 flex flex-col"
          >
            {/* Header */}
            <div className={`${plan.color} text-white p-6 rounded-t-lg`}>
              <h2 className="text-2xl font-bold">{plan.name}</h2>
              <p className="text-xl mt-2">{plan.price}</p>
            </div>

            {/* Content */}
            <div className="p-6 flex-1 flex flex-col">
              <p className="mb-4">{plan.description}</p>
              <ul className="mb-6 space-y-2">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-center">
                    ✅ <span className="ml-2">{feature}</span>
                  </li>
                ))}
              </ul>

              {/* Primary: Paystack (real external link) */}
              <a
                href={plan.payUrl}
                className="mt-auto block text-center bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
                title={`Pay for ${plan.name} via Paystack`}
              >
                Pay with Paystack
              </a>

              {/* Secondary: go to Profile and remember the chosen plan */}
              <button
                onClick={() => {
                  try {
                    localStorage.setItem("pendingPlan", plan.name); // e.g. "Student"
                  } catch {}
                  setActivePage && setActivePage("Profile");
                }}
                className="mt-2 w-full bg-gray-200 hover:bg-gray-300 text-gray-900 dark:text-gray-900 px-4 py-2 rounded"
                title="Prefer to set up your profile first?"
              >
                Set up profile first
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Helper to re-run success verification if users return manually */}
      <div className="max-w-6xl mx-auto mt-6 text-center">
        <button
          onClick={() => (window.location.href = "/payments/success")}
          className="text-sm underline underline-offset-2 hover:opacity-80"
          title="If you've paid already, click to verify and activate your plan"
        >
          Already paid? Click here to verify & activate
        </button>
        <p className="text-xs text-gray-500 mt-2">
          After a successful payment, Paystack redirects to{" "}
          <code>/payments/success?plan=&lt;student|parent|school&gt;&amp;reference=...</code>.
        </p>
      </div>
    </div>
  );
}



