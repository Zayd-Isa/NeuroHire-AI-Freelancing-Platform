USE NeuroLanceHubDB;
GO

CREATE TABLE Freelancers (
    FreelancerID INT IDENTITY(1,1) PRIMARY KEY,
    FullName VARCHAR(100) NOT NULL,
    Email VARCHAR(100) NOT NULL UNIQUE,
    Password VARCHAR(255) NOT NULL,
    Title VARCHAR(100) NOT NULL,
    Bio VARCHAR(MAX) NULL,
    ProfilePicture VARCHAR(500) NULL,
    HourlyRate DECIMAL(10,2) NOT NULL,
    HourlyRate DECIMAL(10,2) NOT NULL,
    ExperienceYears INT NOT NULL DEFAULT 0,
    Country VARCHAR(60) NOT NULL,
    TotalEarnings DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    AverageRating DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    CompletedProjects INT NOT NULL DEFAULT 0,
    Availability VARCHAR(20) NOT NULL DEFAULT 'Available',
    CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),

    CONSTRAINT CK_Freelancers_Rate CHECK (HourlyRate >= 0),
    CONSTRAINT CK_Freelancers_Exp CHECK (ExperienceYears >= 0),
    CONSTRAINT CK_Freelancers_Rating CHECK (AverageRating >= 0.0 AND AverageRating <= 5.0),
    CONSTRAINT CK_Freelancers_Availability CHECK (Availability IN ('Available', 'Busy', 'Unavailable'))
);GO






CREATE TABLE SkillCategories (
    CategoryID INT IDENTITY(1,1) PRIMARY KEY,
    CategoryName VARCHAR(50) NOT NULL UNIQUE,
    Description VARCHAR(255) NULL
);
GO




CREATE TABLE AISkills (
    SkillID INT IDENTITY(1,1) PRIMARY KEY,
    CategoryID INT NOT NULL,
    SkillName VARCHAR(80) NOT NULL UNIQUE,
    Description VARCHAR(255) NULL,

    CONSTRAINT FK_AISkills_Category FOREIGN KEY (CategoryID) 
        REFERENCES SkillCategories(CategoryID)
);
GO



CREATE TABLE FreelancerSkills (
    FreelancerSkillID INT IDENTITY(1,1) PRIMARY KEY,
    FreelancerID INT NOT NULL,
    SkillID INT NOT NULL,
    ProficiencyLevel VARCHAR(20) NOT NULL DEFAULT 'Intermediate',
    YearsExperience INT NOT NULL DEFAULT 1,

    CONSTRAINT UQ_Freelancer_Skill UNIQUE (FreelancerID, SkillID),
    CONSTRAINT CK_Proficiency CHECK (ProficiencyLevel IN ('Beginner', 'Intermediate', 'Expert')),
    CONSTRAINT FK_FreelancerSkills_Freelancer FOREIGN KEY (FreelancerID) 
        REFERENCES Freelancers(FreelancerID) ON DELETE CASCADE,
    CONSTRAINT FK_FreelancerSkills_Skill FOREIGN KEY (SkillID) 
        REFERENCES AISkills(SkillID) ON DELETE CASCADE
);GO


