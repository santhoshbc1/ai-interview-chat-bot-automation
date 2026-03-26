// ============================
// API CONFIGURATION
// ============================
const API_URL = 'http://localhost:5000';
let interviewId = null;
let currentQuestion = 0;
let questions = [];

// Warn if loaded directly from file:// (server must be running)
if (location.protocol === 'file:') {
    alert('Please open this app via http://localhost:5000 after running `node server.js` in the ai-interviewer folder.');
}

// ============================
// CAMERA VARIABLES
// ============================
let stream = null;
let photoGallery = [];

// ============================
// PAGE NAVIGATION
// ============================
function go(pageId){
    document.querySelectorAll(".page").forEach(p=>{
        p.classList.remove("active");
    });
    document.getElementById(pageId).classList.add("active");
    
    // Update review page with user details when navigating to it
    if(pageId === 'review'){
        updateReviewPage();
    }
    if(pageId === 'questions'){
        loadQuestions();
    }
}

// ============================
// UPDATE REVIEW PAGE
// ============================
function updateReviewPage(){
    const name = document.getElementById("userName").value || "Not set";
    const jobRole = document.getElementById("jobRole").value || "Not set";
    const experience = document.getElementById("experience").value || "Not set";
    const company = document.getElementById("company").value || "Not set";
    
    document.getElementById("reviewName").innerHTML = `✔ Name: ${name}`;
    document.getElementById("reviewJob").innerHTML = `✔ Job Role: ${jobRole}`;
    document.getElementById("reviewExp").innerHTML = `✔ Experience: ${experience}`;
    document.getElementById("reviewCompany").innerHTML = `✔ Company: ${company}`;
}

// ============================
// UPLOAD RESUME
// ============================
function uploadResume() {
    const file = document.getElementById('resumeFile').files[0];
    if (!file) {
        alert('Please select a file.');
        return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    fetch(`${API_URL}/upload-resume`, {
        method: 'POST',
        body: formData
    })
    .then(res => res.json())
    .then(data => {
        if (data.error) {
            alert('Error: ' + data.error);
            return;
        }
        localStorage.setItem('resumeData', JSON.stringify(data));
        displayAnalysis(data);
    })
    .catch(err => {
        console.error(err);
        alert('Upload failed.');
    });
}

function displayAnalysis(data) {
    const resultDiv = document.getElementById('analysisResult');
    resultDiv.innerHTML = `
        <h3>Resume Analysis</h3>
        <p><strong>Skills Detected:</strong> ${data.skills.join(', ') || 'None'}</p>
        <p><strong>Education:</strong> ${data.education.join(', ') || 'None'}</p>
        <p><strong>Projects:</strong> ${data.projects.join('<br>') || 'None'}</p>
        <p><strong>Experience:</strong> ${data.experience}</p>
        <p><strong>Certifications:</strong> ${data.certifications.join(', ') || 'None'}</p>
        <p><strong>Resume Score:</strong> ${data.score}/100</p>
        <p><strong>Strengths:</strong> ${data.strengths.join(', ') || 'None'}</p>
        <p><strong>Weaknesses:</strong> ${data.weaknesses.join(', ') || 'None'}</p>
        <p><strong>Suggested Questions:</strong></p>
        <ul>${data.suggestedQuestions.map(q => `<li>${q}</li>`).join('')}</ul>
    `;
}

// ============================
// LOAD QUESTIONS
// ============================
function loadQuestions() {
    const resumeData = JSON.parse(localStorage.getItem('resumeData'));
    const questions = resumeData && resumeData.suggestedQuestions ? resumeData.suggestedQuestions : ['Tell me about yourself.', 'Why do you want this job?'];
    
    const container = document.getElementById('questionContainer');
    container.innerHTML = questions.map((q, i) => `
        <p><b>Q${i+1}:</b> ${q}</p>
        <textarea id="answer${i+1}" placeholder="Type your answer here..."></textarea>
    `).join('');
}

// ============================
// DISPLAY QUESTION
// ============================
function displayQuestion() {
    const aiQuestion = document.getElementById("aiQuestion");
    if (aiQuestion) {
        aiQuestion.innerText = questions[currentQuestion] || "No more questions.";
    }
}

// ============================
// SUBMIT ANSWER
// ============================
function submitAnswer(answer) {
    if (!interviewId) return;

    fetch(`${API_URL}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interviewId, answer })
    })
    .then(res => res.json())
    .then(data => {
        currentQuestion++;
        if (currentQuestion < questions.length) {
            displayQuestion();
        } else {
            // Finish interview
            finishInterview();
        }
    })
    .catch(err => {
        console.error(err);
        alert('Failed to submit answer.');
    });
}

// ============================
// FINISH INTERVIEW
// ============================
function finishInterview() {
    fetch(`${API_URL}/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interviewId })
    })
    .then(res => res.json())
    .then(data => {
        alert('Interview completed! Check feedback.');
        go('dashboard'); // Or to feedback page
    })
    .catch(err => {
        console.error(err);
        alert('Failed to finish interview.');
    });
}

// ============================
// START INTERVIEW (for button)
// ============================
function startInterview() {
    displayQuestion();
}

// ============================
// START INTERVIEW FROM REVIEW
// ============================
function startInterviewFromReview(){
    // Start the interview via API
    const name = document.getElementById("userName").value;
    const jobRole = document.getElementById("jobRole").value;
    const experience = document.getElementById("experience").value;
    const company = document.getElementById("company").value;
    const resumeData = JSON.parse(localStorage.getItem('resumeData')) || null;

    fetch(`${API_URL}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, jobRole, experience, company, resumeData })
    })
    .then(res => res.json())
    .then(data => {
        interviewId = data.interviewId;
        questions = data.questions || questions;
        currentQuestion = 0;
        go('interview');
        displayQuestion();
    })
    .catch(err => {
        console.error(err);
        alert('Failed to start interview.');
    });
}

// ============================
// INTERVIEW QUESTIONS (Resume-based)
// ============================
const questionBank = [
    "Tell me about yourself.",
    "What are your strengths?",
    "Explain your Python experience.",
    "Describe a challenging project you worked on.",
    "Why should we hire you?"
];

// ============================
// SPEECH RECOGNITION
// ============================
let recognition;

if ("webkitSpeechRecognition" in window) {
    recognition = new webkitSpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = function(event) {
        const userText = event.results[0][0].transcript;
        submitAnswer(userText);
    };

    recognition.onerror = function(event) {
        console.log("Speech error:", event.error);
        
        let errorMessage = "Speech recognition error. ";
        
        switch(event.error){
            case 'no-speech':
                errorMessage += "No speech detected. Please try again or type your answer.";
                break;
            case 'audio-capture':
                errorMessage += "No microphone found. Please use Type mode.";
                switchMode('type');
                break;
            case 'not-allowed':
                errorMessage += "Microphone access denied. Please use Type mode.";
                switchMode('type');
                break;
            default:
                errorMessage += "Please try again or type your answer.";
        }
        
        alert(errorMessage);
        document.getElementById("aiQuestion").innerText = questions[currentQuestion] || "Click Answer to try again";
    };
} else {
    alert("Please use Google Chrome for Speech Recognition.");
    // Show error in speech mode
    setTimeout(() => {
        showSpeechError();
    }, 1000);
}

// ============================
// BUTTON EVENTS
// ============================
document.addEventListener("DOMContentLoaded", function(){
    const startBtn = document.getElementById("startInterviewBtn");
    const answerBtn = document.getElementById("answerBtn");
    const startCameraBtn = document.getElementById('startCameraBtn');
    const stopCameraBtn = document.getElementById('stopCameraBtn');
    const takePhotoBtn = document.getElementById('takePhotoBtn');
    
    // NEW: Tab buttons
    const speakTabBtn = document.getElementById('speakTabBtn');
    const typeTabBtn = document.getElementById('typeTabBtn');
    const submitTypedBtn = document.getElementById('submitTypedBtn');

    if(startBtn){
        startBtn.addEventListener("click", startInterview);
    }

    if(answerBtn){
        answerBtn.addEventListener("click", startListening);
    }
    
    // Camera button listeners
    if(startCameraBtn){
        startCameraBtn.addEventListener('click', startCamera);
    }
    
    if(stopCameraBtn){
        stopCameraBtn.addEventListener('click', stopCamera);
    }
    
    if(takePhotoBtn){
        takePhotoBtn.addEventListener('click', takePhoto);
    }
    
    // NEW: Tab listeners
    if(speakTabBtn){
        speakTabBtn.addEventListener('click', () => switchMode('speak'));
    }
    
    if(typeTabBtn){
        typeTabBtn.addEventListener('click', () => switchMode('type'));
    }
    
    if(submitTypedBtn){
        submitTypedBtn.addEventListener('click', submitTypedAnswer);
    }
    
    // Check speech recognition support on load
    if (!("webkitSpeechRecognition" in window)) {
        showSpeechError();
    }
});

// ============================
// NEW: Switch between Speak and Type modes
// ============================
function switchMode(mode){
    const speakTab = document.getElementById('speakTabBtn');
    const typeTab = document.getElementById('typeTabBtn');
    const speechMode = document.getElementById('speechMode');
    const typeMode = document.getElementById('typeMode');
    const answerBtn = document.getElementById('answerBtn');
    
    if(mode === 'speak'){
        speakTab.classList.add('active');
        typeTab.classList.remove('active');
        speechMode.classList.add('active');
        typeMode.classList.remove('active');
        answerBtn.disabled = false;
    } else {
        speakTab.classList.remove('active');
        typeTab.classList.add('active');
        speechMode.classList.remove('active');
        typeMode.classList.add('active');
        answerBtn.disabled = true;
    }
}

// ============================
// NEW: Submit typed answer
// ============================
function submitTypedAnswer(){
    const typedAnswer = document.getElementById('typedAnswer').value.trim();
    
    if(!typedAnswer){
        alert('Please type your answer first!');
        return;
    }
    
    if(typedAnswer.length < 10){
        alert('Your answer is too short. Please provide a more detailed answer (minimum 10 characters).');
        return;
    }
    
    // Clear the textarea
    document.getElementById('typedAnswer').value = '';
    
    // Submit the answer
    submitAnswer(typedAnswer);
}

// ============================
// NEW: Show speech recognition error
// ============================
function showSpeechError(){
    const speechMode = document.getElementById('speechMode');
    if(speechMode){
        speechMode.innerHTML = `
            <div class="speech-error">
                <p>⚠️ Speech recognition not supported in this browser.<br>
                Please use Chrome, Edge, or switch to Type mode.</p>
            </div>
        `;
    }
    
    // Automatically switch to type mode after a delay
    const typeTabBtn = document.getElementById('typeTabBtn');
    if(typeTabBtn){
        setTimeout(() => {
            typeTabBtn.click();
        }, 2000);
    }
}

// ============================
// CAMERA FUNCTIONS
// ============================

async function startCamera() {
    try {
        // Request camera access
        stream = await navigator.mediaDevices.getUserMedia({ 
            video: true, 
            audio: false  // We're using speech recognition separately
        });
        
        // Display video
        const userVideo = document.getElementById('userVideo');
        const cameraPlaceholder = document.getElementById('cameraPlaceholder');
        
        userVideo.srcObject = stream;
        userVideo.style.display = 'block';
        cameraPlaceholder.style.display = 'none';
        
        // Update button states
        document.getElementById('startCameraBtn').disabled = true;
        document.getElementById('stopCameraBtn').disabled = false;
        document.getElementById('takePhotoBtn').disabled = false;
        
        // Add camera indicator
        const indicator = document.createElement('div');
        indicator.className = 'camera-indicator';
        indicator.id = 'cameraIndicator';
        indicator.innerText = '● LIVE';
        document.querySelector('.user-video').appendChild(indicator);
        
        console.log('Camera started successfully');
        
    } catch (err) {
        console.error('Camera error:', err);
        alert('Unable to access camera. Please ensure camera permissions are granted.');
        
        // Show error in placeholder
        const cameraPlaceholder = document.getElementById('cameraPlaceholder');
        cameraPlaceholder.innerHTML = '❌ Camera access denied<br><small>' + err.message + '</small>';
    }
}

function stopCamera() {
    if (stream) {
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
        stream = null;
        
        // Hide video
        const userVideo = document.getElementById('userVideo');
        const cameraPlaceholder = document.getElementById('cameraPlaceholder');
        
        userVideo.style.display = 'none';
        userVideo.srcObject = null;
        cameraPlaceholder.style.display = 'flex';
        cameraPlaceholder.innerHTML = 'Camera Off';
        
        // Remove indicator
        const indicator = document.getElementById('cameraIndicator');
        if(indicator) indicator.remove();
        
        // Update button states
        document.getElementById('startCameraBtn').disabled = false;
        document.getElementById('stopCameraBtn').disabled = true;
        document.getElementById('takePhotoBtn').disabled = true;
        
        console.log('Camera stopped');
    }
}

function takePhoto() {
    if (!stream) {
        alert('Please start camera first');
        return;
    }
    
    const userVideo = document.getElementById('userVideo');
    const canvas = document.getElementById('photoCanvas');
    const context = canvas.getContext('2d');
    
    // Set canvas dimensions to match video
    canvas.width = userVideo.videoWidth;
    canvas.height = userVideo.videoHeight;
    
    // Draw current video frame to canvas
    context.drawImage(userVideo, 0, 0, canvas.width, canvas.height);
    
    // Convert to image
    const photoData = canvas.toDataURL('image/png');
    
    // Add to gallery
    addPhotoToGallery(photoData);
    
    // Flash effect
    userVideo.classList.add('flash');
    setTimeout(() => {
        userVideo.classList.remove('flash');
    }, 300);
    
    // Optional: Send photo to backend
    // uploadPhoto(photoData);
}

function addPhotoToGallery(photoData) {
    photoGallery.push(photoData);
    
    // Get gallery element
    const photoGalleryDiv = document.getElementById('photoGallery');
    if (!photoGalleryDiv) return;
    
    // Clear and rebuild gallery (limit to last 5 photos)
    photoGalleryDiv.innerHTML = '';
    const recentPhotos = photoGallery.slice(-5);
    
    recentPhotos.forEach((photo, index) => {
        const img = document.createElement('img');
        img.src = photo;
        img.alt = `Interview photo ${index + 1}`;
        img.title = `Photo ${index + 1}`;
        img.onclick = () => viewPhoto(photo);
        photoGalleryDiv.appendChild(img);
    });
    
    // Update photo count in feedback if available
    const photosTaken = document.getElementById('photosTaken');
    if(photosTaken){
        photosTaken.innerText = photoGallery.length;
    }
}

function viewPhoto(photoData) {
    // Open photo in new window
    const win = window.open();
    win.document.write(`<img src="${photoData}" style="max-width:100%; max-height:100%;">`);
}

// Optional: Upload photo to backend
function uploadPhoto(photoData) {
    if (!interviewId) return;
    
    fetch(`${API_URL}/upload-photo`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            interviewId: interviewId,
            photo: photoData,
            timestamp: Date.now()
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log('Photo uploaded:', data);
    })
    .catch(error => {
        console.error('Photo upload failed:', error);
    });
}

// ============================
// START INTERVIEW - Calls Backend
// ============================
function startInterview(){
    const name = document.getElementById("userName").value;
    const jobRole = document.getElementById("jobRole").value;
    const experience = document.getElementById("experience").value;
    const company = document.getElementById("company").value;

    if(!name || !jobRole){
        alert("Please enter your name and job role first!");
        go('dashboard');
        return;
    }

    // Show loading state
    document.getElementById("aiQuestion").innerText = "Starting interview...";
    
    // Enable camera button
    const startCameraBtn = document.getElementById('startCameraBtn');
    if(startCameraBtn) {
        startCameraBtn.disabled = false;
    }

    // Call backend to start interview
    fetch(`${API_URL}/start`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            name: name,
            jobRole: jobRole,
            experience: experience,
            company: company
        })
    })
    .then(response => {
        if(!response.ok){
            throw new Error('Server error');
        }
        return response.json();
    })
    .then(data => {
        interviewId = data.interviewId;
        console.log('Interview started with ID:', interviewId);
        
        // Set up questions
        questions = [...questionBank];
        currentQuestion = 0;
        
        // Update question counter
        updateQuestionCounter();
        
        // Reset score display
        document.getElementById('liveScore').innerText = 'Score: 0';
        
        // Reset photo gallery
        photoGallery = [];
        document.getElementById('photoGallery').innerHTML = '';
        
        // Start first question
        askQuestion();
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Failed to connect to server. Make sure backend is running!');
    });
}

// ============================
// UPDATE QUESTION COUNTER
// ============================
function updateQuestionCounter() {
    const counter = document.getElementById('questionCounter');
    if(counter) {
        counter.innerText = `Question ${currentQuestion + 1}/${questions.length}`;
    }
}

// ============================
// ASK QUESTION
// ============================
function askQuestion(){
    if(currentQuestion < questions.length){
        const question = questions[currentQuestion];
        document.getElementById("aiQuestion").innerText = question;
        updateQuestionCounter();
        speak(question);
        
        // Enable answer button based on active mode
        const answerBtn = document.getElementById("answerBtn");
        const activeTab = document.querySelector('.tab-btn.active');
        if(activeTab && activeTab.id === 'speakTabBtn'){
            answerBtn.disabled = false;
        } else {
            answerBtn.disabled = true;
        }
        
        // Clear typed answer for new question
        document.getElementById('typedAnswer').value = '';
        
        // Switch to speech mode by default if supported
        if ("webkitSpeechRecognition" in window) {
            switchMode('speak');
        } else {
            switchMode('type');
        }
    } else {
        finishInterview();
    }
}

// ============================
// START LISTENING
// ============================
function startListening(){
    if (!("webkitSpeechRecognition" in window)) {
        alert('Speech recognition not supported. Please use Type mode.');
        switchMode('type');
        return;
    }
    
    if(recognition){
        recognition.start();
        document.getElementById("aiQuestion").innerText = "🎤 Listening... Speak now!";
        
        // Visual feedback on mic
        const micIcon = document.querySelector('.mic-icon');
        if(micIcon){
            micIcon.style.animation = 'none';
            micIcon.offsetHeight; // Trigger reflow
            micIcon.style.animation = 'mic-pulse 1s infinite';
        }
    }
}

// ============================
// SUBMIT ANSWER - Calls Backend
// ============================
function submitAnswer(answer){
    if(!interviewId){
        alert('Interview not started properly!');
        return;
    }

    // Show thinking state
    document.getElementById("aiQuestion").innerText = "🤔 Evaluating your answer...";
    
    // Disable answer button while processing
    const answerBtn = document.getElementById("answerBtn");
    if(answerBtn) answerBtn.disabled = true;

    // Send answer to backend
    fetch(`${API_URL}/answer`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            interviewId: interviewId,
            answer: answer
        })
    })
    .then(response => {
        if(!response.ok){
            throw new Error('Server error');
        }
        return response.json();
    })
    .then(data => {
        console.log('Answer evaluated. Current score:', data.currentScore);
        
        // Update live score display
        document.getElementById('liveScore').innerText = `Score: ${data.currentScore}`;
        
        // Move to next question
        currentQuestion++;
        
        // Small delay before next question
        setTimeout(askQuestion, 1500);
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Failed to submit answer. Continuing anyway...');
        
        // Continue even if server fails
        currentQuestion++;
        setTimeout(askQuestion, 1500);
    });
}

// ============================
// FINISH INTERVIEW - Calls Backend
// ============================
function finishInterview(){
    // Stop camera if it's running
    stopCamera();
    
    if(!interviewId){
        go('feedback');
        document.getElementById("feedbackText").innerText = 
            "Interview completed locally.\n\nNote: Not saved to server.";
        return;
    }

    // Update feedback stats
    document.getElementById('questionsAnswered').innerText = questions.length;
    document.getElementById('photosTaken').innerText = photoGallery.length;

    // Call backend to finish interview
    fetch(`${API_URL}/finish`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            interviewId: interviewId
        })
    })
    .then(response => {
        if(!response.ok){
            throw new Error('Server error');
        }
        return response.json();
    })
    .then(data => {
        // Navigate to feedback page
        go('feedback');
        
        // Display feedback from server
        document.getElementById("feedbackText").innerHTML = 
            `<strong>${data.feedback}</strong>`;
        document.getElementById("finalScore").innerText = data.totalScore;
    })
    .catch(error => {
        console.error('Error:', error);
        go('feedback');
        document.getElementById("feedbackText").innerText = 
            "Interview completed but failed to get feedback from server.";
        document.getElementById("finalScore").innerText = "?";
    });
}

// ============================
// TEXT TO SPEECH
// ============================
function speak(text){
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = 1;
    speech.pitch = 1;
    window.speechSynthesis.speak(speech);
}

// ============================
// DOWNLOAD REPORT
// ============================
function downloadReport() {
    const name = document.getElementById("userName").value;
    const jobRole = document.getElementById("jobRole").value;
    const feedback = document.getElementById("feedbackText").innerText;
    const score = document.getElementById("finalScore").innerText;
    const photos = photoGallery.length;
    
    const report = `
AI INTERVIEW REPORT
===================
Name: ${name}
Job Role: ${jobRole}
Date: ${new Date().toLocaleString()}

RESULTS
=======
Final Score: ${score}/10
Photos Taken: ${photos}
Questions Answered: 5

FEEDBACK
========
${feedback}

    `;
    
    // Create download link
    const blob = new Blob([report], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `interview-report-${name}.txt`;
    a.click();
}

// ============================
// VIEW ALL INTERVIEWS (Optional)
// ============================
function viewAllInterviews(){
    fetch(`${API_URL}/interviews`)
    .then(response => response.json())
    .then(data => {
        console.log('All interviews:', data);
        alert('Check console for all interviews (F12)');
    })
    .catch(error => {
        console.error('Error fetching interviews:', error);
    });
}