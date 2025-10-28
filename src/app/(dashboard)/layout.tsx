export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        <header style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 24 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>Prospecting Agent</h1>
          <nav style={{ display: "flex", gap: 12 }}>
            <a href="/">Dashboard</a>
            <a href="/prospects">Prospects</a>
            <a href="/campaigns">Campaigns</a>
            <a href="/cadences">Cadences</a>
            <a href="/outbox">Outbox</a>
            <a href="/meetings">Meetings</a>
            <a href="/settings">Settings</a>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
