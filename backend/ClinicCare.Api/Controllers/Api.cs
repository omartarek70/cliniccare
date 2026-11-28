using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ClinicCare.Api.Data;
using ClinicCare.Api.Models;
using ClinicCare.Api.Services;

namespace ClinicCare.Api.Controllers;

public record LoginRequest(string Email, string Password);
public record UserDto(int Id, string Email, string FullName, string Role, int? DoctorId);
public record LoginResponse(string Token, UserDto User);
public record PatientRequest(string Name, string Phone, DateOnly? BirthDate, string? Gender, string? Allergies);
public record BookRequest(int PatientId, int DoctorId, DateTime Start, string? Reason);
public record VisitRequest(string Diagnosis, string? Notes, string? Prescription, List<ExtraItem>? Extras);
public record ExtraItem(string Description, decimal Amount);
public record PayRequest(decimal Amount, string Method);

[ApiController, Route("api/auth")]
public class AuthController(AppDbContext db, TokenService tokens) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest r)
    {
        var email = (r.Email ?? "").Trim().ToLowerInvariant();
        var u = await db.Users.FirstOrDefaultAsync(x => x.Email == email);
        if (u == null || !PasswordService.Verify(r.Password ?? "", u.PasswordHash)) return Unauthorized(new { message = "Wrong email or password." });
        return new LoginResponse(tokens.Create(u), new UserDto(u.Id, u.Email, u.FullName, u.Role, u.DoctorId));
    }
}

[ApiController, Authorize, Route("api/doctors")]
public class DoctorsController(AppDbContext db) : ControllerBase
{
    [HttpGet] public Task<List<Doctor>> List() => db.Doctors.Where(d => d.Active).OrderBy(d => d.Id).ToListAsync();

    // Free 30-minute slots for a doctor on a day.
    [HttpGet("{id:int}/slots")]
    public async Task<IActionResult> Slots(int id, [FromQuery] DateOnly date)
    {
        var d = await db.Doctors.FindAsync(id); if (d == null) return NotFound();
        var day = date.ToDateTime(TimeOnly.MinValue);
        var taken = await db.Appointments.Where(a => a.DoctorId == id && a.Start >= day && a.Start < day.AddDays(1) && a.Status != ApptStatus.Cancelled).Select(a => a.Start).ToListAsync();
        var slots = new List<object>();
        for (var t = day.AddHours(d.StartHour); t < day.AddHours(d.EndHour); t = t.AddMinutes(30))
            slots.Add(new { start = t, free = !taken.Contains(t) && t > DateTime.UtcNow });
        return Ok(slots);
    }
}

[ApiController, Authorize, Route("api/patients")]
public class PatientsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? q)
    {
        var query = db.Patients.AsQueryable();
        // Doctors only see patients who have an appointment with them.
        if (User.Role() == "Doctor") { var d = User.DoctorId(); query = query.Where(p => db.Appointments.Any(a => a.PatientId == p.Id && a.DoctorId == d)); }
        if (!string.IsNullOrWhiteSpace(q)) { var s = q.Trim().ToLower(); query = query.Where(p => p.Name.ToLower().Contains(s) || p.Phone.Contains(s)); }
        return Ok(await query.OrderBy(p => p.Name).ToListAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var p = await db.Patients.FindAsync(id); if (p == null) return NotFound();
        var role = User.Role();
        if (role == "Doctor" && !await db.Appointments.AnyAsync(a => a.PatientId == id && a.DoctorId == User.DoctorId())) return Forbid();
        var appts = await db.Appointments.Include(a => a.Doctor).Where(a => a.PatientId == id).OrderByDescending(a => a.Start).Take(30)
            .Select(a => new { a.Id, a.Start, a.Status, doctor = a.Doctor!.Name, a.Reason }).ToListAsync();
        // Clinical notes are for Doctor and Admin only. Reception gets no diagnosis.
        object? visits = null;
        if (role is "Doctor" or "Admin")
            visits = await db.Visits.Include(v => v.Doctor).Where(v => v.PatientId == id).OrderByDescending(v => v.At)
                .Select(v => new { v.Id, v.At, doctor = v.Doctor!.Name, v.Diagnosis, v.Prescription, v.Notes }).ToListAsync();
        var inv = role == "Doctor" ? null : await db.Invoices.Where(i => i.PatientId == id).OrderByDescending(i => i.CreatedAt).Select(i => new { i.Id, i.Number, i.Total, i.Paid, i.CreatedAt }).ToListAsync();
        return Ok(new { patient = p, appointments = appts, visits, invoices = inv });
    }

    [Authorize(Roles = "Admin,Receptionist"), HttpPost]
    public async Task<IActionResult> Create(PatientRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || string.IsNullOrWhiteSpace(r.Phone)) return BadRequest(new { message = "Name and phone are required." });
        if (await db.Patients.AnyAsync(p => p.Phone == r.Phone.Trim())) return Conflict(new { message = "A patient with this phone number already exists." });
        var p = new Patient { Name = r.Name.Trim(), Phone = r.Phone.Trim(), BirthDate = r.BirthDate, Gender = r.Gender ?? "", Allergies = r.Allergies ?? "" };
        db.Patients.Add(p); await db.SaveChangesAsync(); return Ok(p);
    }
}

[ApiController, Authorize, Route("api/appointments")]
public class AppointmentsController(AppDbContext db) : ControllerBase
{
    object Row(Appointment a) => new { a.Id, a.Start, a.DurationMin, Status = a.Status.ToString(), patient = a.Patient?.Name, patientId = a.PatientId, patientPhone = a.Patient?.Phone, doctor = a.Doctor?.Name, a.DoctorId, a.Reason, a.ReminderSentAt };

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] DateOnly? date, [FromQuery] int? doctorId)
    {
        var q = db.Appointments.Include(a => a.Patient).Include(a => a.Doctor).AsQueryable();
        if (User.Role() == "Doctor") doctorId = User.DoctorId();
        if (doctorId.HasValue) q = q.Where(a => a.DoctorId == doctorId);
        if (date.HasValue) { var d = date.Value.ToDateTime(TimeOnly.MinValue); q = q.Where(a => a.Start >= d && a.Start < d.AddDays(1)); }
        return Ok((await q.OrderBy(a => a.Start).ToListAsync()).Select(Row));
    }

    [Authorize(Roles = "Admin,Receptionist"), HttpPost]
    public async Task<IActionResult> Book(BookRequest r)
    {
        var d = await db.Doctors.FindAsync(r.DoctorId); var p = await db.Patients.FindAsync(r.PatientId);
        if (d == null || !d.Active || p == null) return BadRequest(new { message = "Unknown doctor or patient." });
        if (r.Start <= DateTime.UtcNow) return BadRequest(new { message = "Cannot book a time in the past." });
        if (r.Start.Minute % 30 != 0 || r.Start.Second != 0) return BadRequest(new { message = "Appointments start on the hour or half hour." });
        if (r.Start.Hour < d.StartHour || r.Start.Hour >= d.EndHour) return BadRequest(new { message = $"{d.Name} works {d.StartHour}:00 to {d.EndHour}:00." });
        if (r.Start.DayOfWeek == DayOfWeek.Friday) return BadRequest(new { message = "The clinic is closed on Fridays." });
        if (await db.Appointments.AnyAsync(a => a.DoctorId == d.Id && a.Start == r.Start && a.Status != ApptStatus.Cancelled)) return Conflict(new { message = "That slot is already taken." });
        if (await db.Appointments.AnyAsync(a => a.PatientId == p.Id && a.Start == r.Start && a.Status != ApptStatus.Cancelled)) return Conflict(new { message = "This patient already has an appointment at that time." });
        var a = new Appointment { PatientId = p.Id, DoctorId = d.Id, Start = r.Start, Reason = r.Reason ?? "" };
        db.Appointments.Add(a); await db.SaveChangesAsync();
        a.Patient = p; a.Doctor = d; return Ok(Row(a));
    }

    [Authorize(Roles = "Admin,Receptionist"), HttpPost("{id:int}/{verb}")]
    public async Task<IActionResult> Change(int id, string verb)
    {
        var a = await db.Appointments.Include(x => x.Patient).Include(x => x.Doctor).FirstOrDefaultAsync(x => x.Id == id); if (a == null) return NotFound();
        var to = verb switch { "check-in" => ApptStatus.CheckedIn, "cancel" => ApptStatus.Cancelled, "no-show" => ApptStatus.NoShow, _ => (ApptStatus?)null };
        if (to == null) return NotFound();
        var ok = to == ApptStatus.CheckedIn ? a.Status == ApptStatus.Booked : to == ApptStatus.Cancelled ? a.Status is ApptStatus.Booked or ApptStatus.CheckedIn : a.Status == ApptStatus.Booked;
        if (!ok) return BadRequest(new { message = $"Cannot {verb} an appointment that is {a.Status}." });
        a.Status = to.Value; await db.SaveChangesAsync(); return Ok(Row(a));
    }

    // Doctor finishes a visit: records diagnosis, creates the invoice (consultation fee + extras).
    [Authorize(Roles = "Doctor"), HttpPost("{id:int}/complete")]
    public async Task<IActionResult> Complete(int id, VisitRequest r)
    {
        var a = await db.Appointments.Include(x => x.Doctor).FirstOrDefaultAsync(x => x.Id == id); if (a == null) return NotFound();
        if (a.DoctorId != User.DoctorId()) return Forbid();
        if (a.Status != ApptStatus.CheckedIn) return BadRequest(new { message = "The patient must be checked in first." });
        if (string.IsNullOrWhiteSpace(r.Diagnosis)) return BadRequest(new { message = "Diagnosis is required." });
        if (r.Extras?.Any(e => e.Amount < 0 || string.IsNullOrWhiteSpace(e.Description)) == true) return BadRequest(new { message = "Invalid extra item." });
        var v = new Visit { AppointmentId = a.Id, PatientId = a.PatientId, DoctorId = a.DoctorId, Diagnosis = r.Diagnosis.Trim(), Notes = r.Notes ?? "", Prescription = r.Prescription ?? "" };
        db.Visits.Add(v); a.Status = ApptStatus.Completed; await db.SaveChangesAsync();
        var inv = new Invoice { Number = $"INV-{1000 + await db.Invoices.CountAsync() + 1}", PatientId = a.PatientId, VisitId = v.Id };
        inv.Items.Add(new InvoiceItem { Description = $"Consultation, {a.Doctor!.Specialty}", Amount = a.Doctor.Fee });
        foreach (var e in r.Extras ?? []) inv.Items.Add(new InvoiceItem { Description = e.Description.Trim(), Amount = e.Amount });
        inv.Total = inv.Items.Sum(i => i.Amount);
        db.Invoices.Add(inv); await db.SaveChangesAsync();
        return Ok(new { visitId = v.Id, invoice = inv.Number, inv.Total });
    }
}

[ApiController, Authorize(Roles = "Admin,Receptionist"), Route("api/invoices")]
public class InvoicesController(AppDbContext db) : ControllerBase
{
    static object Row(Invoice i) => new { i.Id, i.Number, patient = i.Patient?.Name, i.PatientId, i.Total, i.Paid, balance = i.Total - i.Paid, status = i.Paid >= i.Total ? "Paid" : i.Paid > 0 ? "Partial" : "Unpaid", i.CreatedAt,
        items = i.Items.Select(x => new { x.Description, x.Amount }), payments = i.Payments.Select(p => new { p.Amount, p.Method, p.At }) };

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? status)
    {
        var all = await db.Invoices.Include(i => i.Patient).Include(i => i.Items).Include(i => i.Payments).OrderByDescending(i => i.CreatedAt).Take(200).ToListAsync();
        string St(Invoice i) => i.Paid >= i.Total ? "Paid" : i.Paid > 0 ? "Partial" : "Unpaid";
        if (!string.IsNullOrEmpty(status)) all = all.Where(i => St(i).Equals(status, StringComparison.OrdinalIgnoreCase)).ToList();
        var list = all.Select(Row).ToList();
        return Ok(list);
    }

    [HttpPost("{id:int}/pay")]
    public async Task<IActionResult> Pay(int id, PayRequest r)
    {
        var i = await db.Invoices.Include(x => x.Patient).Include(x => x.Items).Include(x => x.Payments).FirstOrDefaultAsync(x => x.Id == id); if (i == null) return NotFound();
        if (r.Amount <= 0) return BadRequest(new { message = "Amount must be positive." });
        if (r.Amount > i.Total - i.Paid) return BadRequest(new { message = $"Amount exceeds the balance ({i.Total - i.Paid})." });
        if (r.Method is not ("Cash" or "Card" or "Transfer")) return BadRequest(new { message = "Unknown payment method." });
        i.Payments.Add(new Payment { Amount = r.Amount, Method = r.Method }); i.Paid += r.Amount;
        await db.SaveChangesAsync(); return Ok(Row(i));
    }
}

[ApiController, Authorize(Roles = "Admin,Receptionist"), Route("api/reminders")]
public class RemindersController(AppDbContext db) : ControllerBase
{
    // Appointments in the next 24h that have not been reminded. Sending is simulated (no SMS gateway in the demo).
    [HttpGet("due")]
    public async Task<IActionResult> Due()
    {
        var now = DateTime.UtcNow;
        var list = await db.Appointments.Include(a => a.Patient).Include(a => a.Doctor)
            .Where(a => a.Status == ApptStatus.Booked && a.Start > now && a.Start <= now.AddHours(24) && a.ReminderSentAt == null).OrderBy(a => a.Start).ToListAsync();
        return Ok(list.Select(a => new { a.Id, a.Start, patient = a.Patient!.Name, phone = a.Patient.Phone, doctor = a.Doctor!.Name,
            message = $"Hello {a.Patient.Name}, reminder of your appointment with {a.Doctor.Name} on {a.Start:ddd d MMM} at {a.Start:HH:mm}." }));
    }

    [HttpPost("send")]
    public async Task<IActionResult> Send()
    {
        var now = DateTime.UtcNow;
        var list = await db.Appointments.Where(a => a.Status == ApptStatus.Booked && a.Start > now && a.Start <= now.AddHours(24) && a.ReminderSentAt == null).ToListAsync();
        foreach (var a in list) a.ReminderSentAt = now;
        await db.SaveChangesAsync(); return Ok(new { marked = list.Count, simulated = true });
    }
}

[ApiController, Authorize, Route("api/dashboard")]
public class DashboardController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var today = DateTime.UtcNow.Date; var role = User.Role();
        var aq = db.Appointments.AsQueryable();
        if (role == "Doctor") { var d = User.DoctorId(); aq = aq.Where(a => a.DoctorId == d); }
        var todayA = await aq.Where(a => a.Start >= today && a.Start < today.AddDays(1)).GroupBy(a => a.Status).Select(g => new { s = g.Key, n = g.Count() }).ToListAsync();
        int N(ApptStatus s) => todayA.FirstOrDefault(x => x.s == s)?.n ?? 0;
        var days = Enumerable.Range(0, 7).Select(i => today.AddDays(-6 + i)).ToList();
        var visits = await db.Visits.Where(v => v.At >= days[0] && (role != "Doctor" || v.DoctorId == User.DoctorId())).Select(v => v.At).ToListAsync();
        // Aggregated in memory so the same code runs on SQLite (local) and PostgreSQL (hosted).
        var inv = role == "Doctor" ? null : await db.Invoices.Select(i => new { i.Total, i.Paid }).ToListAsync();
        var money = inv == null ? null : new { billed = inv.Sum(i => i.Total), collected = inv.Sum(i => i.Paid), unpaidInvoices = inv.Count(i => i.Paid < i.Total) };
        return Ok(new
        {
            today = new { total = todayA.Sum(x => x.n), booked = N(ApptStatus.Booked), checkedIn = N(ApptStatus.CheckedIn), completed = N(ApptStatus.Completed), cancelled = N(ApptStatus.Cancelled), noShow = N(ApptStatus.NoShow) },
            patients = role == "Doctor" ? await db.Patients.CountAsync(p => db.Appointments.Any(a => a.PatientId == p.Id && a.DoctorId == User.DoctorId())) : await db.Patients.CountAsync(),
            visitsPerDay = days.Select(d => new { day = d.ToString("MMM d"), count = visits.Count(v => v.Date == d) }),
            money
        });
    }
}
