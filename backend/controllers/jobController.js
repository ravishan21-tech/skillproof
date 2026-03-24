const db = require('../config/db');

/**
 * POST /api/jobs
 */
const createJob = async (req, res) => {
  try {
    const { title, description, required_skills, skill_level, experience_level, location, job_type, deadline } = req.body;

    if (!title || !description) {
      return res.status(400).json({ success: false, message: 'Title and description required' });
    }

    const [result] = await db.query(
      `INSERT INTO jobs (company_id, title, description, required_skills, skill_level, experience_level, location, job_type, deadline)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title,
        description,
        JSON.stringify(required_skills || []),
        skill_level || 'intermediate',
        experience_level || '',
        location || '',
        job_type || 'full-time',
        deadline || null
      ]
    );

    res.status(201).json({ success: true, message: 'Job posted', jobId: result.insertId });
  } catch (err) {
    console.error('Create job error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * GET /api/jobs
 */
const getJobs = async (req, res) => {
  try {
    const [jobs] = await db.query(
      `SELECT j.*, u.name as company_name, u.email as company_email
       FROM jobs j JOIN users u ON j.company_id = u.id
       WHERE j.is_active = TRUE AND (j.deadline IS NULL OR j.deadline >= CURRENT_DATE)
       ORDER BY j.created_at DESC`
    );

    jobs.forEach(j => {
      if (j.required_skills && typeof j.required_skills === 'string') {
        j.required_skills = JSON.parse(j.required_skills);
      }
    });

    res.json({ success: true, jobs });
  } catch (err) {
    console.error('Get jobs error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * GET /api/jobs/:id
 */
const getJobById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT j.*, u.name as company_name FROM jobs j JOIN users u ON j.company_id = u.id WHERE j.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Job not found' });

    const job = rows[0];
    if (job.required_skills && typeof job.required_skills === 'string') {
      job.required_skills = JSON.parse(job.required_skills);
    }

    res.json({ success: true, job });
  } catch (err) {
    console.error('Get job error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * GET /api/jobs/my - Recruiter's own jobs
 */
const getMyJobs = async (req, res) => {
  try {
    const [jobs] = await db.query(
      `SELECT j.*, (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as application_count
       FROM jobs j WHERE j.company_id = ? ORDER BY j.created_at DESC`,
      [req.user.id]
    );
    jobs.forEach(j => {
      if (j.required_skills && typeof j.required_skills === 'string') {
        j.required_skills = JSON.parse(j.required_skills);
      }
    });
    res.json({ success: true, jobs });
  } catch (err) {
    console.error('Get my jobs error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * DELETE /api/jobs/:id
 */
const deleteJob = async (req, res) => {
  try {
    await db.query('UPDATE jobs SET is_active = FALSE WHERE id = ? AND company_id = ?', [req.params.id, req.user.id]);
    res.json({ success: true, message: 'Job removed' });
  } catch (err) {
    console.error('Delete job error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { createJob, getJobs, getJobById, getMyJobs, deleteJob };
