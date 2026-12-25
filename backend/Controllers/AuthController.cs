using Dapper;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Helpers;
using PortfolioApi.Models;

namespace PortfolioApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly DbConnectionFactory _db;
    private readonly AuthHelper _authHelper;
    private readonly IWebHostEnvironment _env;

    public AuthController(DbConnectionFactory db, AuthHelper authHelper, IWebHostEnvironment env)
    {
        _db = db;
        _authHelper = authHelper;
        _env = env;
    }

    [HttpPost("dev-set-password")]
    public async Task<IActionResult> DevSetPassword([FromBody] LoginRequest request)
    {
        if (!_env.IsDevelopment())
            return Forbid();

        var realHash = _authHelper.HashPassword(request.Password);

        using var conn = _db.CreateConnection();
        var rowsAffected = await conn.ExecuteAsync(
            @"UPDATE Users
              SET PasswordHash = @Hash, UpdatedAt = SYSUTCDATETIME()
              WHERE Username = @Username;",
            new { Hash = realHash, request.Username });

        if (rowsAffected == 0)
            return NotFound(new { message = $"ไม่พบ Username '{request.Username}' ในฐานข้อมูล" });

        return Ok(new
        {
            message = $"อัปเดต BCrypt Hash ให้ '{request.Username}' เรียบร้อยแล้ว",
            hashPreview = realHash
        });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        using var conn = _db.CreateConnection();

        const string sql = @"
            SELECT
                u.Id, u.Username, u.PasswordHash, u.FullName, u.IsActive,
                r.RoleKey, r.TierLevel
            FROM Users u
            INNER JOIN Roles r ON u.RoleId = r.Id
            WHERE u.Username = @Username;";

        var user = await conn.QueryFirstOrDefaultAsync<UserAuthRecord>(sql, new { request.Username });

        if (user is null || !user.IsActive || !_authHelper.VerifyPassword(request.Password, user.PasswordHash))
            return Unauthorized(new { message = "Username หรือ Password ไม่ถูกต้อง" });

        await conn.ExecuteAsync(
            "UPDATE Users SET LastLoginAt = SYSUTCDATETIME() WHERE Id = @Id;",
            new { user.Id });

        var token = _authHelper.CreateToken(user.Id, user.Username, user.RoleKey, user.TierLevel);

        return Ok(new
        {
            token,
            user = new
            {
                user.Id,
                user.Username,
                user.FullName,
                user.RoleKey,
                user.TierLevel
            }
        });
    }
}