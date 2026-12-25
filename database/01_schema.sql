-- สร้างฐานข้อมูล (ถ้ารันบน Local SQL Server)
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'PortfolioDB')
BEGIN
    CREATE DATABASE PortfolioDB;
END
GO

USE PortfolioDB;
GO

-- =============================================
-- 1. ตาราง Roles (กำหนดลำดับขั้นและ Tier)
-- =============================================
CREATE TABLE Roles (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    RoleKey NVARCHAR(30) NOT NULL UNIQUE,      -- 'admin', 'executive', 'manager', 'operator'
    RoleNameTh NVARCHAR(100) NOT NULL,         -- ชื่อภาษาไทยสำหรับโชว์บน UI
    RoleNameEn NVARCHAR(100) NOT NULL,         -- ชื่อภาษาอังกฤษสำหรับโชว์บน UI
    -- เลขยิ่งมาก อำนาจยิ่งสูง (เว้นระยะ 25, 50, 75, 100 เผื่อแทรกระดับในอนาคต)
    TierLevel INT NOT NULL UNIQUE,
    Description NVARCHAR(255) NULL
);

-- =============================================
-- 2. ตาราง Users (เชื่อมกับ Roles ด้วย Foreign Key)
-- =============================================
CREATE TABLE Users (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Username NVARCHAR(50) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,       -- เก็บเฉพาะ BCrypt / Argon2id Hash
    FullName NVARCHAR(150) NOT NULL,
    RoleId INT NOT NULL,                       -- เชื่อมไปยัง Roles.Id
    IsActive BIT NOT NULL DEFAULT 1,
    LastLoginAt DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_Users_Roles FOREIGN KEY (RoleId) REFERENCES Roles(Id)
);

CREATE INDEX IX_Users_RoleId ON Users(RoleId);
GO

-- =============================================
-- 3. ตาราง PageSections (คุมการเพิ่ม-ลด/สลับลำดับหน้าเว็บ)
-- =============================================
CREATE TABLE PageSections (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    -- รหัสอ้างอิงชนิดของ Section เช่น 'hero', 'works', 'skills', 'contact'
    SectionKey NVARCHAR(50) NOT NULL UNIQUE,
    TitleEn NVARCHAR(150) NOT NULL,
    TitleTh NVARCHAR(150) NOT NULL,
    -- เก็บข้อมูลยืดหยุ่นของแต่ละ Section เป็น JSON (เช่น คำโปรยใน Hero หรือลิงก์โซเชียล)
    ContentJson NVARCHAR(MAX) NULL,
    -- ใช้เรียงลำดับจากบนลงล่าง (1, 2, 3...)
    SortOrder INT NOT NULL DEFAULT 0,
    -- 1 = แสดงบนหน้าเว็บ, 0 = ซ่อนไว้
    IsVisible BIT NOT NULL DEFAULT 1,
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

-- =============================================
-- 4. ตาราง Projects (เก็บผลงานฝั่ง Art และ Dev)
-- =============================================
CREATE TABLE Projects (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    -- บังคับให้ใส่ได้เฉพาะ 'art' หรือ 'dev'
    Category NVARCHAR(20) NOT NULL CHECK (Category IN ('art', 'dev')),
    TitleEn NVARCHAR(200) NOT NULL,
    TitleTh NVARCHAR(200) NOT NULL,
    DescriptionEn NVARCHAR(MAX) NULL,
    DescriptionTh NVARCHAR(MAX) NULL,
    ThumbnailUrl NVARCHAR(500) NULL,
    ProjectUrl NVARCHAR(500) NULL,
    -- เก็บแท็กคั่นด้วยลูกน้ำ เช่น 'ZBrush,Blender,Substance' หรือ 'C#,SQL,React'
    Tags NVARCHAR(300) NULL,
    SortOrder INT NOT NULL DEFAULT 0,
    IsVisible BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

-- สร้าง Index เพื่อให้หน้าเว็บดึงข้อมูล (GET) เร็วขึ้น
CREATE INDEX IX_PageSections_SortOrder ON PageSections(IsVisible, SortOrder);
CREATE INDEX IX_Projects_Category_Sort ON Projects(Category, IsVisible, SortOrder);
GO