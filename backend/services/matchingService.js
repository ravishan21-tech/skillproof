/**
 * Compute match score between applicant and job
 * 
 * Weights:
 *  - Skills match         → 40%
 *  - Project score        → 25%
 *  - Verification score   → 20%
 *  - Experience           → 10%
 *  - (Certifications)     → 5% (reserved)
 */
const computeMatchScore = (applicantSkills, applicantProjects, applicantVerifications, job) => {
  const requiredSkills = job.required_skills || [];

  // ─── Skills Match (40%) ─────────────────────────────────
  let skillsMatchScore = 0;
  const matchedSkills = [];
  const missingSkills = [];

  if (requiredSkills.length > 0) {
    const applicantSkillNames = applicantSkills.map(s => s.name.toLowerCase());
    requiredSkills.forEach(reqSkill => {
      if (applicantSkillNames.includes(reqSkill.toLowerCase())) {
        matchedSkills.push(reqSkill);
      } else {
        missingSkills.push(reqSkill);
      }
    });
    skillsMatchScore = (matchedSkills.length / requiredSkills.length) * 40;
  } else {
    skillsMatchScore = 20; // No requirements = partial credit
  }

  // ─── Project Score (25%) ────────────────────────────────
  let projectScore = 0;
  if (applicantProjects.length > 0) {
    const avgProjectScore = applicantProjects.reduce((sum, p) => sum + (p.project_score || 0), 0)
      / applicantProjects.length;
    projectScore = (avgProjectScore / 100) * 25;
  }

  // ─── Verification Score (20%) ───────────────────────────
  let verificationScore = 0;
  if (applicantVerifications.length > 0) {
    const avgVerification = applicantVerifications.reduce((sum, v) => sum + (v.verification_score || 0), 0)
      / applicantVerifications.length;
    verificationScore = (avgVerification / 100) * 20;
  }

  // ─── Experience Match (10%) ─────────────────────────────
  let experienceScore = 5; // Default partial credit

  // ─── Total ──────────────────────────────────────────────
  const totalScore = Math.round(skillsMatchScore + projectScore + verificationScore + experienceScore);

  // ─── Feedback ───────────────────────────────────────────
  const feedback = [];
  if (missingSkills.length > 0) {
    feedback.push(`Missing skills: ${missingSkills.join(', ')}`);
  }
  if (applicantProjects.length === 0) {
    feedback.push('Add analyzed projects to boost your score');
  }
  if (verificationScore < 10) {
    feedback.push('Verify your GitHub projects to increase trust score');
  }

  return {
    match_score: Math.min(100, totalScore),
    skills_match: Math.round(skillsMatchScore),
    matched_skills: matchedSkills,
    missing_skills: missingSkills,
    feedback: feedback.join('. ')
  };
};

module.exports = { computeMatchScore };
