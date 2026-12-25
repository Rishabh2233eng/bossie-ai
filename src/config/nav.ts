export type NavEntry = { href: string; label: string; icon: string; group: string };

export const dashboardNav: NavEntry[] = [
  { href: "/dashboard", label: "Overview", icon: "overview", group: "Start" },
  { href: "/dashboard/ideas", label: "Ideas", icon: "ideas", group: "Start" },
  { href: "/dashboard/interview", label: "Interview", icon: "interview", group: "Start" },
  { href: "/dashboard/copilot", label: "Founder copilot", icon: "interview", group: "Start" },
  { href: "/dashboard/business-analysis", label: "Analysis", icon: "analysis", group: "Build" },
  { href: "/dashboard/business-plan", label: "Business plan", icon: "plan", group: "Build" },
  { href: "/dashboard/branding", label: "Branding", icon: "branding", group: "Build" },
  { href: "/dashboard/marketing", label: "Marketing", icon: "marketing", group: "Build" },
  { href: "/dashboard/pitch-deck", label: "Pitch deck", icon: "deck", group: "Build" },
  { href: "/dashboard/financial-planning", label: "Financials", icon: "financials", group: "Build" },
  { href: "/dashboard/action-plan", label: "Action plan", icon: "tasks", group: "Run" },
  { href: "/dashboard/compliance", label: "Compliance", icon: "tasks", group: "Run" },
  { href: "/dashboard/funding", label: "Funding and investors", icon: "funding", group: "Run" },
  { href: "/dashboard/documents", label: "Documents", icon: "documents", group: "Run" },
  { href: "/dashboard/notifications", label: "Email reminders", icon: "settings", group: "Account" },
  { href: "/dashboard/privacy", label: "Privacy and data", icon: "privacy", group: "Account" },
  { href: "/dashboard/settings", label: "Settings", icon: "settings", group: "Account" },
  { href: "/dashboard/billing", label: "Billing", icon: "billing", group: "Account" },
];

export const adminNav: NavEntry[] = [
  { href: "/admin", label: "Overview", icon: "overview", group: "Monitor" },
  { href: "/admin/users", label: "Users", icon: "users", group: "Monitor" },
  { href: "/admin/subscriptions", label: "Subscriptions", icon: "billing", group: "Monitor" },
  { href: "/admin/usage", label: "Usage", icon: "usage", group: "Monitor" },
  { href: "/admin/errors", label: "Errors", icon: "errors", group: "Monitor" },
  { href: "/admin/privacy", label: "Privacy", icon: "privacy", group: "Manage" },
  { href: "/admin/content", label: "Content", icon: "content", group: "Manage" },
  { href: "/admin/funding-sources", label: "Funding sources", icon: "funding", group: "Manage" },
  { href: "/admin/compliance", label: "Compliance", icon: "tasks", group: "Manage" },
  { href: "/admin/system-settings", label: "System settings", icon: "system", group: "Manage" },
];
