namespace PortfolioApi.Models;

public record LoginRequest(string Username, string Password);

public sealed class UserAuthRecord
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public string RoleKey { get; set; } = string.Empty;
    public int TierLevel { get; set; }
}