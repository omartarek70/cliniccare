namespace ClinicCare.Api.Models;

public enum ApptStatus { Booked, CheckedIn, Completed, Cancelled, NoShow }
public class User { public int Id { get; set; } public string Email { get; set; } = ""; public string FullName { get; set; } = ""; public string PasswordHash { get; set; } = ""; public string Role { get; set; } = "Receptionist"; public int? DoctorId { get; set; } }
public class Doctor { public int Id { get; set; } public string Name { get; set; } = ""; public string Specialty { get; set; } = ""; public decimal Fee { get; set; } public int StartHour { get; set; } = 9; public int EndHour { get; set; } = 17; public bool Active { get; set; } = true; }
public class Patient { public int Id { get; set; } public string Name { get; set; } = ""; public string Phone { get; set; } = ""; public DateOnly? BirthDate { get; set; } public string Gender { get; set; } = ""; public string Allergies { get; set; } = ""; public DateTime CreatedAt { get; set; } = DateTime.UtcNow; }
public class Appointment
{
    public int Id { get; set; }
    public int PatientId { get; set; } public Patient? Patient { get; set; }
    public int DoctorId { get; set; } public Doctor? Doctor { get; set; }
    public DateTime Start { get; set; } public int DurationMin { get; set; } = 30;
    public ApptStatus Status { get; set; } = ApptStatus.Booked;
    public string Reason { get; set; } = "";
    public DateTime? ReminderSentAt { get; set; }
}
public class Visit { public int Id { get; set; } public int AppointmentId { get; set; } public int PatientId { get; set; } public Patient? Patient { get; set; } public int DoctorId { get; set; } public Doctor? Doctor { get; set; } public DateTime At { get; set; } = DateTime.UtcNow; public string Diagnosis { get; set; } = ""; public string Notes { get; set; } = ""; public string Prescription { get; set; } = ""; }
public class Invoice
{
    public int Id { get; set; } public string Number { get; set; } = "";
    public int PatientId { get; set; } public Patient? Patient { get; set; }
    public int? VisitId { get; set; }
    public decimal Total { get; set; } public decimal Paid { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<InvoiceItem> Items { get; set; } = new();
    public List<Payment> Payments { get; set; } = new();
}
public class InvoiceItem { public int Id { get; set; } public int InvoiceId { get; set; } public string Description { get; set; } = ""; public decimal Amount { get; set; } }
public class Payment { public int Id { get; set; } public int InvoiceId { get; set; } public decimal Amount { get; set; } public string Method { get; set; } = "Cash"; public DateTime At { get; set; } = DateTime.UtcNow; }
