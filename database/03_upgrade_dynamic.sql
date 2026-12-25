USE PortfolioDB;
GO

-- 1. สร้างตารางเก็บข้อความจากฟอร์มติดต่อจ้างงาน
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ContactMessages')
BEGIN
    CREATE TABLE ContactMessages (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        ClientName NVARCHAR(150) NOT NULL,
        ClientEmail NVARCHAR(150) NOT NULL,
        JobType NVARCHAR(50) NOT NULL,
        Deadline DATE NULL,
        Budget INT NOT NULL DEFAULT 0,
        Brief NVARCHAR(MAX) NULL,
        IsRead BIT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

-- 2. อัปเดต Hero ให้เก็บรูป Portrait และคำโปรยใน ContentJson
UPDATE PageSections
SET ContentJson = N'{
    "badgeTh": "พร้อมรับงานโปรเจกต์คัดสรร · หาดใหญ่, ประเทศไทย",
    "badgeEn": "Available for select projects · Hat Yai, Thailand",
    "subtitleTh": "นายศุภกร สิทธิยานนท์ (เจฟฟ์) — ผสานทักษะด้านศิลปะ 2D/3D และงาน Multimedia เข้ากับโลก Software Engineering (C#, SQL, Web)",
    "subtitleEn": "Suppakorn Sittiyanon (Jeff) — Bridging 2D/3D Art & Multimedia with Software Engineering (C#, SQL, Web).",
    "portraitUrl": "https://placehold.co/640x800/18181b/22d3ee?text=Suppakorn+S."
}'
WHERE SectionKey = 'hero';
GO

-- 3. เพิ่ม Section 'skills' สำหรับคุมสไลเดอร์ความสามารถและการเรียนรู้จากหลังบ้าน
IF NOT EXISTS (SELECT 1 FROM PageSections WHERE SectionKey = 'skills')
BEGIN
    INSERT INTO PageSections (SectionKey, TitleEn, TitleTh, ContentJson, SortOrder, IsVisible)
    VALUES (
        'skills',
        'Capabilities & Learning',
        N'ทักษะและความชำนาญ',
        N'{
            "have": [
                {"name": "Photoshop / Illustrator", "level": 100},
                {"name": "Blender / ZBrush / Substance", "level": 90},
                {"name": "After Effects / Premiere Pro", "level": 85},
                {"name": "C# / ASP.NET Core / SQL Server", "level": 70}
            ],
            "learning": [
                {"name": "Full-Stack Architecture & Docker", "level": 75},
                {"name": "Discrete Math & Algorithms", "level": 60},
                {"name": "TypeScript / React", "level": 50},
                {"name": "Python & AI Integration", "level": 40}
            ]
        }',
        3,
        1
    );
END
GO