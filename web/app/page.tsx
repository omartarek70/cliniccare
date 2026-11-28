import Link from 'next/link';
export default function Home() {
  return (
    <main className="hero">
      <div className="hero-in">
        <div className="logo"><span className="mark">CC</span> ClinicCare</div>
        <h1>Appointments, patient files and billing for your clinic.</h1>
        <p>For clinics, dental centres and physiotherapy centres. Reception books and checks patients in, doctors record the visit and the invoice is created automatically, reminders go out for tomorrow's appointments.</p>
        <div className="row"><Link className="btn" href="/login">Staff sign in</Link></div>
      </div>
    </main>
  );
}
