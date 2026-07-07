var firebaseConfig = {
    apiKey: "AIzaSyCwvV2Lfx7NU8iz--kIo1TSdN1dc1Au6as",
    authDomain: "smart-agriculture-ea544.firebaseapp.com",
    databaseURL: "https://smart-agriculture-ea544-default-rtdb.firebaseio.com",
    projectId: "smart-agriculture-ea544",
    storageBucket: "smart-agriculture-ea544.firebasestorage.app",
    messagingSenderId: "1075750565138",
    appId: "1:1075750565138:web:5a07141936a1f26031efcb",
    measurementId: "G-5RL5PHVVX5"
};

if (!firebase.apps.length) { firebase.initializeApp(firebaseConfig); }
var db = firebase.database();
var currentFarmId = null;

let chartTempInstance, chartHumInstance, chartSoilInstance;
let sparkTemp, sparkHum, sparkSoil;
let currentFanLevel = 0; 

function updateRealTimeClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    document.getElementById('realtime-clock').innerText = `⏱️ SYSTEM CLOCK: ${hours}:${minutes}:${seconds} | 📅 ${day}/${month}/${year}`;
}
updateRealTimeClock();
setInterval(updateRealTimeClock, 1000);

function setupFirebaseListeners(newFarmId) {
    if (currentFarmId) { db.ref('farms/' + currentFarmId).off(); }
    currentFarmId = newFarmId;

    db.ref('farms/' + currentFarmId).on('value', snap => {
        let data = snap.val();
        if (data) {
            document.getElementById('nhietdo').innerText = (data.nhietdo !== undefined ? data.nhietdo : '--') + ' °C';
            document.getElementById('doam').innerText = (data.doam !== undefined ? data.doam : '--') + ' %';
            document.getElementById('doamdat').innerText = (data.doamdat !== undefined ? data.doamdat : '--') + ' %';
            
            updatePumpUIFromServer(data.maybom || 0);
            updateFanUI(data.quat || 0);
            updateBinaryDeviceUI('den', data.den || 0);
        }
    });
}

function updatePumpUIFromServer(value) {
    const slider = document.getElementById('pump-slider');
    const text = document.getElementById('status-maybom');
    const icon = document.getElementById('icon-maybom');
    
    slider.value = value;
    text.innerText = value + '%';
    
    if(value > 0) {
        text.classList.add('status-active');
        icon.classList.add('pulsing');
    } else {
        text.classList.remove('status-active');
        icon.classList.remove('pulsing');
    }
}

function updateSliderUI(value) {
    document.getElementById('status-maybom').innerText = value + '%';
}

function updateFanUI(level) {
    currentFanLevel = level;
    const text = document.getElementById('status-quat');
    const icon = document.getElementById('icon-quat');
    
    if (level > 0) { 
        text.innerText = 'LEVEL ' + level;
        text.style.color = '#f59e0b';
        icon.classList.add('spinning');
        icon.style.animationDuration = (1.5 / level) + 's';
    } else {
        text.innerText = 'OFF';
        text.style.color = 'var(--status-danger)';
        icon.classList.remove('spinning');
    }
}

function updateBinaryDeviceUI(deviceName, status) {
    const icon = document.getElementById('icon-' + deviceName);
    const text = document.getElementById('status-' + deviceName);
    
    if (status == 1) { 
        text.innerText = 'ON';
        text.classList.add('status-active');
        icon.classList.add('glowing');
    } else {
        text.innerText = 'OFF';
        text.classList.remove('status-active');
        icon.classList.remove('glowing');
    }
}

function controlDevice(deviceName, state) {
    db.ref('farms/' + currentFarmId + '/' + deviceName).set(parseInt(state));
}

function increaseFanLevel() {
    const maxLevel = 3;
    let nextLevel = currentFanLevel >= maxLevel ? maxLevel : currentFanLevel + 1;
    controlDevice('quat', nextLevel);
}

async function fetchAndRenderCharts(farmId) {
    const farmConfigs = { 'farm1': '3405607', 'farm2': '3413489', 'farm3': '3413490' };
    const channelId = farmConfigs[farmId];
    
    try {
        const response = await fetch(`https://api.thingspeak.com/channels/${channelId}/feeds.json?results=60`);
        const result = await response.json();
        const feeds = result.feeds;

        const labels = feeds.map(f => {
            let d = new Date(f.created_at);
            return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
        });
        const tempData = feeds.map(f => parseFloat(f.field1));
        const humData = feeds.map(f => parseFloat(f.field2));
        const soilData = feeds.map(f => parseFloat(f.field3));

        if(chartTempInstance) chartTempInstance.destroy();
        if(chartHumInstance) chartHumInstance.destroy();
        if(chartSoilInstance) chartSoilInstance.destroy();
        if(sparkTemp) sparkTemp.destroy();
        if(sparkHum) sparkHum.destroy();
        if(sparkSoil) sparkSoil.destroy();

        chartTempInstance = renderChart('chart-temp', labels, tempData, 'Temperature (°C)', '#ef4444');
        chartHumInstance = renderChart('chart-hum', labels, humData, 'Humidity (%)', '#3b82f6');
        chartSoilInstance = renderChart('chart-soil', labels, soilData, 'Soil Moisture (%)', '#10b981');

        sparkTemp = renderSparkline('spark-temp', tempData, '#ef4444');
        sparkHum = renderSparkline('spark-hum', humData, '#3b82f6');
        sparkSoil = renderSparkline('spark-soil', soilData, '#10b981');

    } catch (error) {
        console.error("Fetch Data Error: ", error);
    }
}

function renderSparkline(canvasId, data, colorStr) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    return new Chart(ctx, {
        type: 'line',
        data: { labels: data, datasets: [{ data: data, borderColor: colorStr, borderWidth: 2, pointRadius: 0, tension: 0.4 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: { x: { display: false }, y: { display: false } },
            layout: { padding: 0 }
        }
    });
}

function renderChart(canvasId, labels, data, datasetLabel, colorStr) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: datasetLabel,
                data: data,
                borderColor: colorStr,
                backgroundColor: colorStr + '20',
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 4,
                fill: true,
                tension: 0.3 
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { maxTicksLimit: 6 } },
                y: { grid: { color: '#f1f5f9' }, beginAtZero: false }
            },
            interaction: { mode: 'index', intersect: false }
        }
    });
}

function switchFarm(farmId, buttonElement) {
    document.querySelectorAll('.farm-btn').forEach(btn => btn.classList.remove('active'));
    buttonElement.classList.add('active');
    
    let titleText = buttonElement.innerText.trim();
    document.getElementById('current-farm-title').innerText = "Monitoring: " + titleText;
    
    setupFirebaseListeners(farmId);
    fetchAndRenderCharts(farmId);
}

setupFirebaseListeners('farm1');
fetchAndRenderCharts('farm1');

function saveThresholds() {
    let tempMax = parseFloat(document.getElementById('input-temp-max').value);
    let soilMin = parseInt(document.getElementById('input-soil-min').value);
    
    db.ref('farms/' + currentFarmId + '/thresholds').set({
        temp_max: tempMax,
        soil_min: soilMin
    });
    alert("Đã đồng bộ ngưỡng cấu hình xuống Trạm!");
}

function toggleAutoMode(isAuto) {
    let modeValue = isAuto ? 1 : 0;
    db.ref('farms/' + currentFarmId + '/auto_mode').set(modeValue);
}

function setupFirebaseListeners(newFarmId) {
    if (currentFarmId) { db.ref('farms/' + currentFarmId).off(); }
    currentFarmId = newFarmId;

    db.ref('farms/' + currentFarmId).on('value', snap => {
        let data = snap.val();
        if (data) {
            document.getElementById('nhietdo').innerText = (data.nhietdo !== undefined ? data.nhietdo : '--') + ' °C';
            document.getElementById('doam').innerText = (data.doam !== undefined ? data.doam : '--') + ' %';
            document.getElementById('doamdat').innerText = (data.doamdat !== undefined ? data.doamdat : '--') + ' %';
            
            updatePumpUIFromServer(data.maybom || 0);
            updateFanUI(data.quat || 0);
            updateBinaryDeviceUI('den', data.den || 0);

            if (data.thresholds) {
                document.getElementById('input-temp-max').value = data.thresholds.temp_max || 35;
                document.getElementById('input-soil-min').value = data.thresholds.soil_min || 40;
            }
            
            let isAuto = (data.auto_mode === 1);
            document.getElementById('auto-mode-toggle').checked = isAuto;
            document.getElementById('mode-text').innerText = isAuto ? "AUTO MODE" : "MANUAL MODE";
            document.getElementById('mode-text').style.color = isAuto ? "var(--accent-blue)" : "var(--text-secondary)";

            let controlGrid = document.querySelector('.control-grid');
            if (isAuto) {
                controlGrid.classList.add('disabled-control');
            } else {
                controlGrid.classList.remove('disabled-control');
            }
        }
    });
}

const LLM_API_KEY = "AQ.Ab8RN6LDhPyU_EVF_3OWtw8JBPRxDgGp6YkX85x7WE9JDCEoFg"; 
async function askAIAgent() {
    const inputEl = document.getElementById('ai-prompt-input');
    const chatBox = document.getElementById('ai-chat-box');
    const userQuery = inputEl.value.trim();
    if (!userQuery) return;

    appendChatMessage("User", userQuery, "#0f172a");
    inputEl.value = "";
    appendChatMessage("Gemini-2.5-flash", "Đang đồng bộ dữ liệu toàn hệ thống và phân tích...", "var(--text-secondary)");

    try {
        const farmConfigs = { 'farm1': '3405607', 'farm2': '3413489', 'farm3': '3413490' };
        
        const fetchPromises = Object.entries(farmConfigs).map(async ([farmId, channelId]) => {
            const tsResponse = await fetch(`https://api.thingspeak.com/channels/${channelId}/feeds.json?results=10`);
            const tsData = await tsResponse.json();
            
            let farmContext = `--- DỮ LIỆU ${farmId.toUpperCase()} ---\n`;
            tsData.feeds.forEach(f => {
                farmContext += `- Giờ: ${new Date(f.created_at).toLocaleTimeString()}, Nhiệt độ: ${f.field1}°C, Độ ẩm: ${f.field2}%, Đất: ${f.field3}%\n`;
            });
            return farmContext;
        });

        const allFarmsData = await Promise.all(fetchPromises);
        const globalContextData = allFarmsData.join("\n\n");

        const systemPrompt = `Bạn là Kỹ sư Nông nghiệp Thông minh, quản lý hệ thống IoT đa trạm (Multi-Farm). 
        Dưới đây là dữ liệu cảm biến thời gian thực của TOÀN BỘ 3 nông trại:
        
        ${globalContextData}
        
        Yêu cầu của người quản lý: "${userQuery}"
        Quy tắc trả lời: Phân tích khách quan, chính xác dựa trên số liệu. Đưa ra khuyến nghị trực tiếp. Không giải thích vòng vo.`;

        const llmResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${LLM_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: systemPrompt }] }]
            })
        });

        if (!llmResponse.ok) {
            const errorData = await llmResponse.json();
            throw new Error(`Google API Error: ${errorData.error.message}`);
        }
        
        const llmResult = await llmResponse.json();
        const aiAnswer = llmResult.candidates[0].content.parts[0].text;

        chatBox.lastElementChild.remove(); 
        appendChatMessage("Gemini-2.5-flash", aiAnswer, "var(--accent-blue)");

    } catch (error) {
        console.error(error);
        chatBox.lastElementChild.remove();
        appendChatMessage("System Error", error.message, "var(--status-danger)");
    }
}

function appendChatMessage(sender, message, color) {
    const chatBox = document.getElementById('ai-chat-box');
    const msgDiv = document.createElement('div');
    msgDiv.style.marginBottom = "10px";
    msgDiv.innerHTML = `<strong style="color: ${color};">${sender}:</strong> ${message.replace(/\n/g, '<br>')}`;
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight; 
}

const videoEl = document.getElementById('webcam');
const canvasEl = document.getElementById('face-canvas');
const authStatus = document.getElementById('auth-status');
const authOverlay = document.getElementById('auth-overlay');
const mainDashboard = document.getElementById('main-dashboard');

async function loadFaceModels() {
    try {
        const MODEL_URL = 'https://justadudewhohacks.github.io/face-api.js/models';
        await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
            faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
            faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
        ]);
        authStatus.innerText = "Sẵn sàng. Vui lòng cho phép truy cập Camera.";
        startCamera();
    } catch (e) {
        authStatus.innerText = "Lỗi tải mô hình AI. Kiểm tra mạng.";
        authStatus.style.color = "var(--status-danger)";
    }
}

async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: "user" } 
        });
        videoEl.srcObject = stream;
        
        videoEl.onloadedmetadata = () => {
            document.getElementById('btn-scan').style.display = "block";
            authStatus.innerText = "Đã xác định được gương mặt. Nhấn Quét.";
        };
    } catch (err) {
        authStatus.innerText = "Quyền Camera bị từ chối hoặc không có thiết bị phần cứng.";
        authStatus.style.color = "var(--status-danger)";
    }
}

async function scanFace() {
    authStatus.innerText = "Đang phân tích...";
    
    // 1. ÉP KIỂU VÀ KHỞI TẠO BIẾN VECTOR ĐỘC LẬP
    const triFaceDescriptor = new Float32Array([
        -0.09649448841810226,0.11923223733901978,0.12438846379518509,0.06109149754047394,
        -0.014591044746339321,-0.05257658287882805,-0.11608831584453583,-0.12353363633155823,
        0.155959814786911,-0.014997577294707298,0.250314325094223,-0.016641154885292053,
        -0.18342353403568268,-0.09877671301364899,-0.02011316828429699,0.13558429479599,
        -0.19796831905841827,-0.07278180867433548,-0.028950778767466545,-0.04678013548254967,
        0.04327746108174324,0.005509226117283106,0.041691143065690994,0.06627384573221207,
        -0.06428168714046478,-0.37556368112564087,-0.08938371390104294,-0.11935736238956451,
        0.008592267520725727,-0.05890414118766785,-0.07766945660114288,0.03365682438015938,
        -0.16935622692108154,-0.07774867862462997,-0.022067148238420486,0.06256244331598282,
        -0.03051508218050003,-0.01365172490477562,0.16470251977443695,-0.064517080783844,
        -0.14505575597286224,0.04239436239004135,0.0465940423309803,0.21562638878822327,
        0.2203902304172516,0.11849696934223175,0.006109682843089104,-0.07359618693590164,
        0.07117403298616409,-0.19033609330654144,0.025489648804068565,0.2116895169019699,
        0.06374984234571457,0.07705383747816086,0.00944913923740387,-0.17009422183036804,
        -0.01856658048927784,0.021822137758135796,-0.13156510889530182,0.01810220070183277,
        0.01041058637201786,-0.07740546762943268,-0.010537260212004185,0.03190624713897705,
        0.23865187168121338,0.1291331648826599,-0.08930701017379761,-0.12050487101078033,
        0.06307332962751389,-0.155605286359787,-0.05568092688918114,0.05364646017551422,
        -0.1488301008939743,-0.19331331551074982,-0.30983880162239075,0.029524214565753937,
        0.4170306622982025,0.01849425956606865,-0.2247472107410431,0.06208782643079758,
        -0.10811766982078552,-0.03245982155203819,0.12217147648334503,0.07591691613197327,
        -0.043553709983825684,-0.0171139445155859,-0.15172715485095978,-0.013182560913264751,
        0.1841677725315094,-0.03652123361825943,-0.020020438358187675,0.19686248898506165,
        0.004240893293172121,0.06525972485542297,0.05264578014612198,0.08694961667060852,
        -0.040422648191452026,0.016778163611888885,-0.16324156522750854,-0.04124204069375992,
        0.06922177225351334,0.026070820167660713,-0.029243262484669685,0.025703607127070427,
        -0.17046590149402618,0.09335961937904358,0.07473375648260117,0.014896417036652565,
        0.036842379719018936,-0.0015110349049791694,-0.14303749799728394,-0.07621236145496368,
        0.18588368594646454,-0.237229123711586,0.22922083735466003,0.1511615365743637,
        0.008921408094465733,0.17942102253437042,0.07140924781560898,0.11446958780288696,
        -0.060786422342061996,-0.04729389399290085,-0.1027427613735199,-0.029564648866653442,
        0.06627079844474792,0.023357504978775978,0.058505330234766006,0.020346540957689285
    ]);

    const partnerFaceDescriptor = new Float32Array([
        -0.09997530281543732,0.165991872549057,0.022682588547468185,-0.07718204706907272,
        -0.0662728026509285,-0.08321422338485718,-0.06471359729766846,-0.09694693982601166,
        0.1543053686618805,-0.0779801607131958,0.28398871421813965,-0.11323542147874832,
        -0.23633305728435516,-0.08140424638986588,-0.06444289535284042,0.22522591054439545,
        -0.23786592483520508,-0.09556221961975098,0.008427061140537262,-0.011974283494055271,
        0.1229979395866394,0.014389274641871452,0.006452439818531275,0.07833724468946457,
        -0.01667776145040989,-0.33404695987701416,-0.11148453503847122,-0.07866048812866211,
        0.020479336380958557,-0.0510798804461956,-0.07847052067518234,0.010982949286699295,
        -0.19468477368354797,-0.1244518831372261,0.04341493546962738,0.034628018736839294,
        -0.02327696979045868,-0.06300743669271469,0.15853509306907654,-0.01559188961982727,
        -0.17644408345222473,0.009274818003177643,0.08975081145763397,0.25939804315567017,
        0.1596018671989441,0.08750177174806595,-0.019847888499498367,-0.14892973005771637,
        0.045283492654561996,-0.1702566295862198,0.00912120658904314,0.13924337923526764,
        0.05732245370745659,0.07783912867307663,-0.019631996750831604,-0.1695442646741867,
        0.025397267192602158,0.09491991251707077,-0.2110220193862915,-0.019412998110055923,
        0.06655792891979218,-0.09580864012241364,-0.015253123827278614,-0.10181917995214462,
        0.293963760137558,0.0871189758181572,-0.14355236291885376,-0.17890001833438873,
        0.09956517815589905,-0.10747268050909042,-0.06673076003789902,0.057409677654504776,
        -0.12474850565195084,-0.17007993161678314,-0.3084724545478821,0.014263119548559189,
        0.37810924649238586,0.05494571849703789,-0.13516105711460114,0.08693450689315796,
        -0.0666850358247757,-0.07263628393411636,0.09567520767450333,0.13199374079704285,
        0.0014326481614261866,0.023336442187428474,-0.08134348690509796,0.014743313193321228,
        0.16973991692066193,-0.09655232727527618,-0.02680320106446743,0.19666576385498047,
        -0.07849117368459702,0.08777055889368057,0.010390227660536766,0.07066000252962112,
        -0.08394665271043777,0.0588482990860939,-0.13105037808418274,0.003156237071380019,
        -0.0011494981590658426,-0.06729084253311157,-0.04701964184641838,0.07908836007118225,
        -0.17001058161258698,0.05106840655207634,0.03329502046108246,-0.0104572344571352,
        -0.06107267364859581,-0.05616331100463867,-0.10134115070104599,-0.026301005855202675,
        0.1297670155763626,-0.2692095935344696,0.2704589068889618,0.17449364066123962,
        0.07417497038841248,0.1568969488143921,0.09847885370254517,0.04215025156736374,
        -0.00040161568904295564,-0.09264273196458817,-0.20058631896972656,-0.01634681411087513,
        0.11712705343961716,-0.025199977681040764,0.12455802410840988,-0.00033717916812747717
    ]);

    const labeledDescriptors = [
        new faceapi.LabeledFaceDescriptors('System Admin (Trí)', [triFaceDescriptor]),
        new faceapi.LabeledFaceDescriptors('System Admin (Suntiphap)', [partnerFaceDescriptor])
    ];

    const faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, 0.55);
    
    const detection = await faceapi.detectSingleFace(videoEl, new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
    const snapshotBlob = await captureVideoFrame();
    
    if (!detection) {
        authStatus.innerText = "Cảnh báo: Không phát hiện khuôn mặt.";
        authStatus.style.color = "var(--status-danger)";
        await logSecurityEvent("FAILED_NO_FACE", snapshotBlob);
        return;
    }

    const bestMatch = faceMatcher.findBestMatch(detection.descriptor);
    
    if (bestMatch.label !== 'unknown') {
        console.log(`Đăng nhập thành công: ${bestMatch.label}`);
        await logSecurityEvent(`SUCCESS_${bestMatch.label}`, snapshotBlob);
        
        videoEl.srcObject.getTracks().forEach(track => track.stop());
        authOverlay.style.display = "none";
        mainDashboard.style.display = "grid"; 
    } else {
        authStatus.innerText = `Truy cập bị từ chối. Sai số: ${bestMatch.distance.toFixed(2)}`;
        authStatus.style.color = "var(--status-danger)";
        await logSecurityEvent("FAILED_UNAUTHORIZED", snapshotBlob);
    }
}

function captureVideoFrame() {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = videoEl.videoWidth;
        canvas.height = videoEl.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob((blob) => { resolve(blob); }, 'image/jpeg', 0.8);
    });
}

async function logSecurityEvent(status, imageBlob) {
    const timestamp = Date.now();
    const fileName = `audit_${timestamp}.jpg`;
    
    try {
        const storageRef = firebase.storage().ref('security_snapshots/' + fileName);
        await storageRef.put(imageBlob);
        
        const downloadUrl = await storageRef.getDownloadURL();
        
        await db.ref('security_logs/' + timestamp).set({
            status: status,
            time: new Date(timestamp).toLocaleString(),
            image_url: downloadUrl,
            device: navigator.userAgent 
        });
        
        console.log(`[AUDIT LOG] ${status} - Đã ghi nhận lên cơ sở dữ liệu.`);
    } catch (e) {
        console.error("Lỗi ghi Log bảo mật:", e);
    }
}

loadFaceModels();

document.getElementById('theme-toggle').addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    document.getElementById('theme-toggle').innerText = newTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
});