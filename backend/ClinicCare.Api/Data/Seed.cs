using Microsoft.EntityFrameworkCore;
using ClinicCare.Api.Models;
using ClinicCare.Api.Services;
namespace ClinicCare.Api.Data;

public static class Seed
{
    public static async Task RunAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;
        var rnd = new Random(5);
        var docs = new[] {
            new Doctor { Name = "Dr. Laila Mansour", Specialty = "General Practice", Fee = 300 },
            new Doctor { Name = "Dr. Karim Zaki", Specialty = "Dentistry", Fee = 450 },
            new Doctor { Name = "Dr. Hala Younis", Specialty = "Physiotherapy", Fee = 350, StartHour = 10, EndHour = 18 } };
        db.Doctors.AddRange(docs);
        var names = new[] { "Mona Adel", "Hossam Fouad", "Salma Reda", "Tamer Gamal", "Nour El-Din", "Rania Samy", "Yassin Khaled", "Dalia Mostafa", "Amr Shawky", "Heba Lotfy", "Waleed Anwar", "Ola Sherif" };
        var pts = names.Select((n, i) => new Patient { Name = n, Phone = $"+20 10{i % 10} 444 {1000 + i * 37}", Gender = i % 2 == 0 ? "F" : "M", BirthDate = new DateOnly(1965 + rnd.Next(0, 40), rnd.Next(1, 13), rnd.Next(1, 28)), Allergies = i % 5 == 0 ? "Penicillin" : "" }).ToArray();
        db.Patients.AddRange(pts);
        await db.SaveChangesAsync();
        db.Users.AddRange(
            new User { Email = "admin@cliniccare.demo", FullName = "Reem Khalil (Admin)", Role = "Admin", PasswordHash = PasswordService.Hash("Demo@12345") },
            new User { Email = "reception@cliniccare.demo", FullName = "Sara Nabil (Reception)", Role = "Receptionist", PasswordHash = PasswordService.Hash("Demo@12345") },
            new User { Email = "doctor@cliniccare.demo", FullName = "Dr. Laila Mansour", Role = "Doctor", DoctorId = docs[0].Id, PasswordHash = PasswordService.Hash("Demo@12345") });

        var today = DateTime.UtcNow.Date; int inv = 1000;
        var diag = new[] { ("Seasonal flu", "Rest, fluids, paracetamol 500mg every 8h"), ("Hypertension follow-up", "Continue amlodipine 5mg daily"), ("Dental caries", "Filling done, avoid hot drinks for 2h"), ("Lower back strain", "Physio plan 6 sessions, heat packs"), ("Allergic rhinitis", "Cetirizine 10mg at night") };
        for (int day = -10; day <= 4; day++)
        {
            foreach (var d in docs)
            {
                var n = rnd.Next(2, 5);
                var slots = Enumerable.Range(0, (d.EndHour - d.StartHour) * 2).OrderBy(_ => rnd.Next()).Take(n).OrderBy(x => x);
                foreach (var s in slots)
                {
                    var start = today.AddDays(day).AddHours(d.StartHour).AddMinutes(s * 30);
                    if (start.DayOfWeek == DayOfWeek.Friday) continue;
                    var p = pts[rnd.Next(pts.Length)];
                    var a = new Appointment { PatientId = p.Id, DoctorId = d.Id, Start = start, Reason = day < 0 ? "Check-up" : "Consultation" };
                    if (start < DateTime.UtcNow.AddHours(-1)) a.Status = rnd.Next(10) == 0 ? ApptStatus.NoShow : rnd.Next(12) == 0 ? ApptStatus.Cancelled : ApptStatus.Completed;
                    db.Appointments.Add(a);
                    // a patient may already have an overlapping appt from random draw: skip if same patient same time handled by save order
                    await db.SaveChangesAsync();
                    if (a.Status == ApptStatus.Completed)
                    {
                        var dg = diag[rnd.Next(diag.Length)];
                        var v = new Visit { AppointmentId = a.Id, PatientId = p.Id, DoctorId = d.Id, At = start, Diagnosis = dg.Item1, Prescription = dg.Item2, Notes = "" };
                        db.Visits.Add(v); await db.SaveChangesAsync();
                        var i = new Invoice { Number = $"INV-{++inv}", PatientId = p.Id, VisitId = v.Id, CreatedAt = start, Total = d.Fee };
                        i.Items.Add(new InvoiceItem { Description = $"Consultation, {d.Specialty}", Amount = d.Fee });
                        var r = rnd.Next(10);
                        if (r < 6) { i.Paid = i.Total; i.Payments.Add(new Payment { Amount = i.Total, Method = rnd.Next(2) == 0 ? "Cash" : "Card", At = start.AddMinutes(40) }); }
                        else if (r < 8) { i.Paid = Math.Round(i.Total / 2); i.Payments.Add(new Payment { Amount = i.Paid, Method = "Cash", At = start.AddMinutes(40) }); }
                        db.Invoices.Add(i); await db.SaveChangesAsync();
                    }
                }
            }
        }
    }
}
