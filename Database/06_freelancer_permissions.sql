
USE NeuroLanceHubDB;
GO


-- 1. FREELANCERS

GRANT INSERT
ON OBJECT::dbo.Freelancers
TO NeuroHirePaymentReviewAppRole;
GO

GRANT SELECT (
    FreelancerID,
    FullName,
    Email,
    Title,
    Bio,
    HourlyRate,
    ExperienceYears,
    Country,
    TotalEarnings,
    AverageRating,
    CompletedProjects,
    Availability,
    CreatedAt
)
ON OBJECT::dbo.Freelancers
TO NeuroHirePaymentReviewAppRole;
GO

GRANT UPDATE (
    FullName,
    Title,
    Bio,
    HourlyRate,
    ExperienceYears,
    Country,
    Availability
)
ON OBJECT::dbo.Freelancers
TO NeuroHirePaymentReviewAppRole;
GO


-- 2. FREELANCER SKILLS

GRANT INSERT, DELETE
ON OBJECT::dbo.FreelancerSkills
TO NeuroHirePaymentReviewAppRole;
GO

GRANT SELECT (
    FreelancerSkillID,
    FreelancerID,
    SkillID,
    ProficiencyLevel,
    YearsExperience
)
ON OBJECT::dbo.FreelancerSkills
TO NeuroHirePaymentReviewAppRole;
GO


-- 3. AI SKILLS

GRANT SELECT (
    SkillID,
    SkillName
)
ON OBJECT::dbo.AISkills
TO NeuroHirePaymentReviewAppRole;
GO



-- 4. SKILL CATEGORIES

GRANT SELECT (
    CategoryID,
    CategoryName
)
ON OBJECT::dbo.SkillCategories
TO NeuroHirePaymentReviewAppRole;
GO

-- verify the permissions

USE NeuroLanceHubDB;
GO

SELECT
    USER_NAME(dp.grantee_principal_id) AS RoleName,
    dp.permission_name,
    dp.state_desc,
    OBJECT_NAME(dp.major_id) AS TableName
FROM sys.database_permissions dp
WHERE USER_NAME(dp.grantee_principal_id)
    = 'NeuroHirePaymentReviewAppRole'
ORDER BY TableName, permission_name;


-- profile picture permissions
GRANT SELECT, UPDATE
ON OBJECT::dbo.Freelancers (ProfilePicture)
TO [NeuroHirePaymentReviewAppRole];
GO


-- 7. PROJECT BROWSING
GRANT SELECT
ON OBJECT::dbo.Projects
TO [NeuroHirePaymentReviewAppRole];
GO