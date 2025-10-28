export default function Dashboard() {
  return (
    <main>
      <h2 style={{ fontSize: 18, fontWeight: 600 }}>KPI Dashboard</h2>
      <p>Shows Sends, Delivery %, Open %, Reply %, Meetings, Booked % (wire to PostHog or SQL views).</p>
      <ul>
        <li>Trend: last 14 days</li>
        <li>Top campaigns/templates by meeting rate</li>
      </ul>
    </main>
  );
}
