using System.Net;
using System.Net.Mail;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Helpers;
using PortfolioApi.Models;

namespace PortfolioApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContactController : ControllerBase
{
    private readonly DbConnectionFactory _db;
    private readonly IConfiguration _config;

    public ContactController(DbConnectionFactory db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    [HttpPost]
    public async Task<IActionResult> SubmitContact([FromBody] ContactDto dto)
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            INSERT INTO ContactMessages (ClientName, ClientEmail, JobType, Deadline, Budget, Brief)
            OUTPUT INSERTED.Id
            VALUES (@ClientName, @ClientEmail, @JobType, @Deadline, @Budget, @Brief);";

        var newId = await conn.ExecuteScalarAsync<int>(sql, dto);

        var emailSent = false;
        try
        {
            var smtpUser = _config["SmtpSettings:Username"];
            var smtpPass = _config["SmtpSettings:Password"];
            var toEmail = _config["SmtpSettings:ToEmail"];

            if (!string.IsNullOrEmpty(smtpPass) && !smtpPass.Contains("ใส่-App-Password"))
            {
                using var client = new SmtpClient(_config["SmtpSettings:Host"], int.Parse(_config["SmtpSettings:Port"] ?? "587"))
                {
                    Credentials = new NetworkCredential(smtpUser, smtpPass),
                    EnableSsl = true
                };

                var mail = new MailMessage(smtpUser!, toEmail!)
                {
                    Subject = $"[Portfolio Hire] {dto.JobType} จากคุณ {dto.ClientName} (งบ {dto.Budget:N0} บาท)",
                    Body = $"ชื่อลูกค้า: {dto.ClientName}\nอีเมล: {dto.ClientEmail}\nประเภทงาน: {dto.JobType}\nกำหนดส่ง: {dto.Deadline?.ToString("yyyy-MM-dd") ?? "-"}\nงบประมาณ: {dto.Budget:N0} บาท\n\nบรีฟงาน:\n{dto.Brief}"
                };
                await client.SendMailAsync(mail);
                emailSent = true;
            }
        }
        catch { /* บันทึก SQL สำเร็จแล้ว แม้ SMTP จะมีปัญหา */ }

        return Ok(new { id = newId, emailSent, message = "ส่งข้อมูลเรียบร้อยแล้ว" });
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> GetMessages()
    {
        using var conn = _db.CreateConnection();
        var list = await conn.QueryAsync("SELECT * FROM ContactMessages ORDER BY CreatedAt DESC;");
        return Ok(list);
    }

    [Authorize]
    [HttpPut("{id:int}/read")]
    public async Task<IActionResult> ToggleRead(int id)
    {
        using var conn = _db.CreateConnection();
        var rows = await conn.ExecuteAsync(
            "UPDATE ContactMessages SET IsRead = CASE WHEN IsRead = 1 THEN 0 ELSE 1 END WHERE Id = @Id;",
            new { Id = id });

        if (rows == 0) return NotFound(new { message = "ไม่พบข้อความ" });
        return Ok(new { message = "อัปเดตสถานะแล้ว" });
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteMessage(int id)
    {
        using var conn = _db.CreateConnection();
        var rows = await conn.ExecuteAsync("DELETE FROM ContactMessages WHERE Id = @Id;", new { Id = id });

        if (rows == 0) return NotFound(new { message = "ไม่พบข้อความ" });
        return Ok(new { message = "ลบข้อความแล้ว" });
    }
}