using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Helpers;
using PortfolioApi.Models;

namespace PortfolioApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PageSectionsController : ControllerBase
{
    private readonly DbConnectionFactory _db;
    public PageSectionsController(DbConnectionFactory db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetVisibleSections()
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            SELECT Id, SectionKey, TitleEn, TitleTh, ContentJson, SortOrder, IsVisible
            FROM PageSections
            WHERE IsVisible = 1
            ORDER BY SortOrder ASC;";

        var sections = await conn.QueryAsync(sql);
        return Ok(sections);
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> GetAllSectionsForAdmin()
    {
        using var conn = _db.CreateConnection();
        var sections = await conn.QueryAsync("SELECT * FROM PageSections ORDER BY SortOrder ASC;");
        return Ok(sections);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateSection([FromBody] PageSectionDto dto)
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            INSERT INTO PageSections (SectionKey, TitleEn, TitleTh, ContentJson, SortOrder, IsVisible)
            OUTPUT INSERTED.Id
            VALUES (@SectionKey, @TitleEn, @TitleTh, @ContentJson, @SortOrder, @IsVisible);";

        var newId = await conn.ExecuteScalarAsync<int>(sql, dto);
        return CreatedAtAction(nameof(GetVisibleSections), new { id = newId }, new { id = newId, message = "เพิ่ม Section สำเร็จ" });
    }

    [Authorize]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateSection(int id, [FromBody] PageSectionDto dto)
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            UPDATE PageSections
            SET SectionKey = @SectionKey,
                TitleEn = @TitleEn,
                TitleTh = @TitleTh,
                ContentJson = @ContentJson,
                SortOrder = @SortOrder,
                IsVisible = @IsVisible,
                UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @Id;";

        var rows = await conn.ExecuteAsync(sql, new
        {
            Id = id,
            dto.SectionKey,
            dto.TitleEn,
            dto.TitleTh,
            dto.ContentJson,
            dto.SortOrder,
            dto.IsVisible
        });

        if (rows == 0) return NotFound(new { message = "ไม่พบ Section ที่ต้องการแก้ไข" });
        return Ok(new { message = "อัปเดต Section สำเร็จ" });
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteSection(int id)
    {
        using var conn = _db.CreateConnection();
        var rows = await conn.ExecuteAsync("DELETE FROM PageSections WHERE Id = @Id;", new { Id = id });

        if (rows == 0) return NotFound(new { message = "ไม่พบ Section ที่ต้องการลบ" });
        return Ok(new { message = "ลบ Section สำเร็จ" });
    }
}