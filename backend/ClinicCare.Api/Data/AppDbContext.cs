using Microsoft.EntityFrameworkCore;
using ClinicCare.Api.Models;
namespace ClinicCare.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> o) : DbContext(o)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Doctor> Doctors => Set<Doctor>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<Visit> Visits => Set<Visit>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<InvoiceItem> InvoiceItems => Set<InvoiceItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().HasIndex(u => u.Email).IsUnique();
        b.Entity<Invoice>().HasIndex(u => u.Number).IsUnique();
        b.Entity<Visit>().HasIndex(v => v.AppointmentId).IsUnique();
        b.Entity<Appointment>().Property(x => x.Status).HasConversion<string>();
        b.Entity<Doctor>().Property(x => x.Fee).HasPrecision(18, 2);
        b.Entity<Invoice>().Property(x => x.Total).HasPrecision(18, 2);
        b.Entity<Invoice>().Property(x => x.Paid).HasPrecision(18, 2);
        b.Entity<InvoiceItem>().Property(x => x.Amount).HasPrecision(18, 2);
        b.Entity<Payment>().Property(x => x.Amount).HasPrecision(18, 2);
        b.Entity<Invoice>().HasMany(x => x.Items).WithOne().HasForeignKey(x => x.InvoiceId);
        b.Entity<Invoice>().HasMany(x => x.Payments).WithOne().HasForeignKey(x => x.InvoiceId);
    }
}
