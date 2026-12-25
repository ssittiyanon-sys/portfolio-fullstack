using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PortfolioApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UploadController : ControllerBase
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif"
    };

    private readonly IWebHostEnvironment _env;
    public UploadController(IWebHostEnvironment env) => _env = env;

    [Authorize]
    [HttpPost]
    [RequestSizeLimit(10_485_760)]
    public async Task<IActionResult> UploadImage(IFormFile file)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new { message = "กรุณาเลือกไฟล์รูปภาพ" });

        var ext = Path.GetExtension(file.FileName);
        if (!AllowedExtensions.Contains(ext))
            return BadRequest(new { message = "รองรับเฉพาะไฟล์ JPG, PNG, WEBP หรือ GIF" });

        var webRoot = _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");
        var uploadsDir = Path.Combine(webRoot, "uploads");
        Directory.CreateDirectory(uploadsDir);

        var fileName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var filePath = Path.Combine(uploadsDir, fileName);

        await using var stream = new FileStream(filePath, FileMode.Create);
        await file.CopyToAsync(stream);

        var url = $"{Request.Scheme}://{Request.Host}/uploads/{fileName}";
        return Ok(new { url });
    }
    
    [Authorize]
    [HttpDelete]
    public IActionResult DeleteImage([FromQuery] string? fileName, [FromQuery] string? url)
    {
    var rawTarget = !string.IsNullOrWhiteSpace(fileName) ? fileName : url;
    if (string.IsNullOrWhiteSpace(rawTarget))
        return BadRequest(new { message = "กรุณาระบุ fileName หรือ url" });

    var cleanName = Path.GetFileName(Uri.UnescapeDataString(rawTarget.Split('?')[0]));
    if (string.IsNullOrWhiteSpace(cleanName) || !AllowedExtensions.Contains(Path.GetExtension(cleanName)))
        return BadRequest(new { message = "ชื่อไฟล์ไม่ถูกต้อง" });

    var webRoot = _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");
    var uploadsRoot = Path.GetFullPath(Path.Combine(webRoot, "uploads"));
    var targetPath = Path.GetFullPath(Path.Combine(uploadsRoot, cleanName));

    if (!targetPath.StartsWith(uploadsRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        return BadRequest(new { message = "ไม่อนุญาตให้ลบไฟล์นอกโฟลเดอร์ uploads" });

    if (!System.IO.File.Exists(targetPath))
        return NotFound(new { message = "ไม่พบไฟล์รูปภาพ" });

    System.IO.File.Delete(targetPath);
    return Ok(new { message = "ลบไฟล์รูปภาพเรียบร้อยแล้ว", fileName = cleanName });
}
}