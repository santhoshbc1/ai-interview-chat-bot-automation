console.log("THIS SERVER FILE IS RUNNING");
const express = require("express");
const cors = require("cors");
const multer = require('multer');
const fs = require('fs');
let pdfParse = require('pdf-parse');
if (pdfParse && pdfParse.default) pdfParse = pdfParse.default;
const mammoth = require('mammoth');

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());
app.use(express.static("public")); // Serve frontend

const upload = multer({ dest: 'uploads/' });

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection:', reason);
});

// ================================
// MEMORY STORAGE (Temporary DB)
// ================================

let interviews = [];

// ================================
// RESUME ANALYSIS FUNCTIONS
// ================================

function extractSkills(text) {
    const skillKeywords = ['Java', 'Python', 'SQL', 'React', 'Machine Learning', 'JavaScript', 'Node.js', 'HTML', 'CSS', 'Spring Boot', 'Django', 'Flask'];
    return skillKeywords.filter(skill => text.toLowerCase().includes(skill.toLowerCase()));
}

function extractEducation(text) {
    // Simple regex for degrees
    const degrees = text.match(/\b(Bachelor|Master|PhD|B\.S\.|M\.S\.|B\.Tech|M\.Tech)\b/gi) || [];
    return [...new Set(degrees)]; // Unique
}

function extractProjects(text) {
    // Look for lines containing 'project'
    const lines = text.split('\n');
    return lines.filter(line => line.toLowerCase().includes('project')).slice(0, 5); // Up to 5
}

function extractExperience(text) {
    // Simple: count years or look for experience
    const expMatch = text.match(/(\d+)\s*(year|yr)s?\s*(of\s*)?experience/i);
    return expMatch ? `${expMatch[1]} years` : 'Not specified';
}

function extractCertifications(text) {
    const certKeywords = ['Certified', 'Certification', 'AWS', 'Google Cloud', 'Azure'];
    return certKeywords.filter(cert => text.toLowerCase().includes(cert.toLowerCase()));
}

function analyzeStrengthsWeaknesses(skills, education, projects, experience, certifications) {
    const strengths = [];
    const weaknesses = [];

    if (skills.length > 3) strengths.push('Strong programming background');
    if (projects.length > 0) strengths.push('Multiple projects');
    if (skills.includes('React') || skills.includes('JavaScript')) strengths.push('Good technology stack');

    if (education.length === 0) weaknesses.push('No education details');
    if (experience === 'Not specified') weaknesses.push('No experience mentioned');
    if (certifications.length === 0) weaknesses.push('No certifications');

    return { strengths, weaknesses };
}

function calculateResumeScore(skills, education, projects, experience, certifications) {
    let score = 50; // Base
    score += skills.length * 5;
    score += education.length * 10;
    score += projects.length * 5;
    score += certifications.length * 5;
    if (experience !== 'Not specified') score += 10;
    return Math.min(score, 100);
}

function generateQuestions(skills, projects) {
    const questions = [];
    const skillQuestions = {
        'Java': 'Explain OOP concepts in Java.',
        'Python': 'What is the difference between list and tuple in Python?',
        'SQL': 'Explain JOIN in SQL.',
        'React': 'What is the difference between useState and useEffect?',
        'Machine Learning': 'Explain supervised vs unsupervised learning.',
        'JavaScript': 'What is closure in JavaScript?',
        'Node.js': 'Explain event loop in Node.js.',
        'Spring Boot': 'Explain Dependency Injection in Spring Boot.'
    };

    skills.forEach(skill => {
        if (skillQuestions[skill]) questions.push(skillQuestions[skill]);
    });

    projects.forEach(project => {
        questions.push(`Explain the architecture of your ${project} project.`);
    });

    // Fallback
    if (questions.length < 2) {
        questions.push('Tell me about yourself.');
        questions.push('Why do you want this job?');
    }

    return questions.slice(0, 5); // Up to 5
}

// ================================
// UPLOAD RESUME
// ================================

app.post('/upload-resume', upload.single('resume'), (req, res) => {
    console.log('Received /upload-resume request');

    if (!req.file) {
        console.warn('No file uploaded');
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const filePath = req.file.path;
    const mimeType = req.file.mimetype;

    console.log('Upload:', { filePath, mimeType });

    let extractText = (callback) => {
        if (mimeType === 'application/pdf') {
            fs.readFile(filePath, (err, data) => {
                if (err) {
                    console.error('Read file error:', err);
                    return callback(err);
                }
                try {
                    const pdfParser = new pdfParse.PDFParse({ data });
                    pdfParser.getText()
                        .then(result => callback(null, result.text))
                        .catch(err => {
                            console.error('pdfParser.getText error:', err);
                            callback(err);
                        });
                } catch (err) {
                    console.error('pdfParse instantiation error:', err);
                    callback(err);
                }
            });
        } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            mammoth.extractRawText({ path: filePath })
                .then(result => callback(null, result.value))
                .catch(err => {
                    console.error('mammoth error:', err);
                    callback(err);
                });
        } else {
            callback(new Error('Unsupported file type'));
        }
    };

    extractText((error, text) => {
        if (error) {
            console.error('Extraction error:', error);
            return res.status(500).json({ error: 'Failed to extract text from file. Supported formats: PDF, DOCX.' });
        }

        const skills = extractSkills(text);
        const education = extractEducation(text);
        const projects = extractProjects(text);
        const experience = extractExperience(text);
        const certifications = extractCertifications(text);

        const { strengths, weaknesses } = analyzeStrengthsWeaknesses(skills, education, projects, experience, certifications);
        const score = calculateResumeScore(skills, education, projects, experience, certifications);
        const suggestedQuestions = generateQuestions(skills, projects);

        res.json({
            skills,
            education,
            projects,
            experience,
            certifications,
            strengths,
            weaknesses,
            score,
            suggestedQuestions
        });
    });
});

// ================================
// START INTERVIEW
// ================================

app.post("/start", (req, res) => {

    const { name, jobRole, experience, company, resumeData } = req.body;

    if (!name || !jobRole) {
        return res.status(400).json({ message: "Name and Job Role required" });
    }

    let questions = ['Tell me about yourself.', 'Why do you want this job?']; // Default

    if (resumeData && resumeData.suggestedQuestions) {
        questions = resumeData.suggestedQuestions;
    }

    const interview = {
        id: Date.now(),
        name,
        jobRole,
        experience,
        company,
        questions,
        answers: [],
        score: 0
    };

    interviews.push(interview);

    res.json({
        message: "Interview started",
        interviewId: interview.id,
        questions
    });
});


// ================================
// SUBMIT ANSWER
// ================================

app.post("/answer", (req, res) => {

    const { interviewId, answer } = req.body;

    const interview = interviews.find(i => i.id === interviewId);

    if (!interview) {
        return res.status(404).json({ message: "Interview not found" });
    }

    let score = 0;
    const lower = answer.toLowerCase();

    // Basic evaluation logic
    if (answer.length > 20) score += 2;

    if (
        lower.includes("project") ||
        lower.includes("experience") ||
        lower.includes("skill") ||
        lower.includes("team") ||
        lower.includes("python")
    ) {
        score += 2;
    }

    interview.answers.push(answer);
    interview.score += score;

    res.json({
        message: "Answer evaluated",
        currentScore: interview.score
    });
});


// ================================
// FINISH INTERVIEW
// ================================

app.post("/finish", (req, res) => {

    const { interviewId } = req.body;

    const interview = interviews.find(i => i.id === interviewId);

    if (!interview) {
        return res.status(404).json({ message: "Interview not found" });
    }

    let feedback;

    if (interview.score >= 8) {
        feedback = "Excellent performance. Strong communication skills.";
    } 
    else if (interview.score >= 5) {
        feedback = "Good performance. Try to give more detailed answers.";
    } 
    else {
        feedback = "Needs improvement. Provide structured and confident answers.";
    }

    res.json({
        totalScore: interview.score,
        feedback: feedback
    });
});


// ================================
// VIEW ALL INTERVIEWS (Optional)
// ================================

app.get("/interviews", (req, res) => {
    res.json(interviews);
});

// ================================
// START SERVER
// ================================

app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});