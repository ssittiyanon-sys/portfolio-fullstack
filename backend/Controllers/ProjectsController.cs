using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Helpers;
using PortfolioApi.Models;

namespace PortfolioApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProjectsController : ControllerBase
{
    private readonly DbConnectionFactory _db;
    public ProjectsController(DbConnectionFactory db) => _db = db;

    // 1. READ (Public - All)
    [HttpGet]
    public async Task<IActionResult> GetProjects([FromQuery] string? category)
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            SELECT Id, Category, TitleEn, TitleTh, DescriptionEn, DescriptionTh,
                   ThumbnailUrl, ProjectUrl, Tags, SortOrder, IsVisible, ContentBlocksJson
            FROM Projects
            WHERE IsVisible = 1
              AND (@Category IS NULL OR Category = @Category)
            ORDER BY SortOrder ASC, Id DESC;";

        var projects = await conn.QueryAsync(sql, new { Category = category });
        return Ok(projects);
    }

    // 2. READ (Public - Single project for project.html?id=...)
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetProjectById(int id)
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            SELECT Id, Category, TitleEn, TitleTh, DescriptionEn, DescriptionTh,
                   ThumbnailUrl, ProjectUrl, Tags, SortOrder, IsVisible, ContentBlocksJson
            FROM Projects
            WHERE Id = @Id;";

        var project = await conn.QueryFirstOrDefaultAsync(sql, new { Id = id });
        if (project is null) return NotFound(new { message = "ไม่พบผลงานนี้" });
        return Ok(project);
    }

    // 3. READ (Admin)
    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> GetAllForAdmin()
    {
        using var conn = _db.CreateConnection();
        var projects = await conn.QueryAsync("SELECT * FROM Projects ORDER BY SortOrder ASC, Id DESC;");
        return Ok(projects);
    }

    // 4. CREATE
    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateProject([FromBody] ProjectDto dto)
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            INSERT INTO Projects
                (Category, TitleEn, TitleTh, DescriptionEn, DescriptionTh, ThumbnailUrl, ProjectUrl, Tags, SortOrder, IsVisible, ContentBlocksJson)
            OUTPUT INSERTED.Id
            VALUES
                (@Category, @TitleEn, @TitleTh, @DescriptionEn, @DescriptionTh, @ThumbnailUrl, @ProjectUrl, @Tags, @SortOrder, @IsVisible, @ContentBlocksJson);";

        var newId = await conn.ExecuteScalarAsync<int>(sql, dto);
        return CreatedAtAction(nameof(GetProjectById), new { id = newId }, new { id = newId, message = "เพิ่มผลงานสำเร็จ" });
    }

    // 5. UPDATE
    [Authorize]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateProject(int id, [FromBody] ProjectDto dto)
    {
        using var conn = _db.CreateConnection();
        const string sql = @"
            UPDATE Projects
            SET Category = @Category,
                TitleEn = @TitleEn,
                TitleTh = @TitleTh,
                DescriptionEn = @DescriptionEn,
                DescriptionTh = @DescriptionTh,
                ThumbnailUrl = @ThumbnailUrl,
                ProjectUrl = @ProjectUrl,
                Tags = @Tags,
                SortOrder = @SortOrder,
                IsVisible = @IsVisible,
                ContentBlocksJson = @ContentBlocksJson,
                UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @Id;";

        var rows = await conn.ExecuteAsync(sql, new
        {
            Id = id,
            dto.Category,
            dto.TitleEn,
            dto.TitleTh,
            dto.DescriptionEn,
            dto.DescriptionTh,
            dto.ThumbnailUrl,
            dto.ProjectUrl,
            dto.Tags,
            dto.SortOrder,
            dto.IsVisible,
            dto.ContentBlocksJson
        });

        if (rows == 0) return NotFound(new { message = "ไม่พบผลงานที่ต้องการแก้ไข" });
        return Ok(new { message = "อัปเดตผลงานสำเร็จ" });
    }

    // 6. DELETE
    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteProject(int id)
    {
        using var conn = _db.CreateConnection();
        var rows = await conn.ExecuteAsync("DELETE FROM Projects WHERE Id = @Id;", new { Id = id });

        if (rows == 0) return NotFound(new { message = "ไม่พบผลงานที่ต้องการลบ" });
        return Ok(new { message = "ลบผลงานสำเร็จ" });
    }
}