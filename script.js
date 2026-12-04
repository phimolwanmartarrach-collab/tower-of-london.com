// =====================================================
// Tower of London (ป.3) - ปรับตามคู่มือดำเนินการ ฉบับร่างที่ 2
// เสา 1 = เตี้ย (ใส่ได้ 1)  เสา 2 = กลาง (ใส่ได้ 2)  เสา 3 = สูง (ใส่ได้ 3)
// =====================================================

const capacity = { 3: 3, 2: 2, 1: 1 };
const CODE = { red: "ด", green: "ข", blue: "น" };   // รหัสสีตามแบบบันทึกผล
const TIME_LIMIT = 60;                                // ใช้คิดตัวแปร "ผ่านครั้งที่ 1 ภายใน 60 วินาที"
const LAST_ITEM = 12;
const MAX_TRIALS = 3;

// คู่มือ 5.3 และ 6: แต่ละข้อลองได้ไม่เกิน 3 ครั้ง กลับตำแหน่งเริ่มต้นก่อนลองใหม่
// ผ่าน = จัดได้เหมือนภาพด้วยจำนวนครั้งที่กำหนดพอดีและถูกกติกา
// ผ่านครั้งที่ 1 = 3, ครั้งที่ 2 = 2, ครั้งที่ 3 = 1, ไม่ผ่านทั้ง 3 ครั้ง = 0
function scoreFor(trialNo) {
    return MAX_TRIALS + 1 - trialNo;
}

function startPosition() {
    return { 3: ["green", "red"], 2: ["blue"], 1: [] };
}

// จำนวนครั้งที่ต้องย้าย (0 = ข้อตัวอย่าง)
const itemMoveRequirements = {
    0: 2,
    1: 2, 2: 2, 3: 3, 4: 3,
    5: 4, 6: 4, 7: 4, 8: 4,
    9: 5, 10: 5, 11: 5, 12: 5
};

// ตำแหน่งเป้าหมาย เรียงจากล่างขึ้นบน (ตรวจเทียบกับวิธีย้ายที่ถูกในคู่มือแล้วทุกข้อ)
const targetConfigurations = {
    0:  { 3: ["green", "blue"],        2: [],                  1: ["red"] },
    1:  { 3: [],                       2: ["blue", "green"],   1: ["red"] },
    2:  { 3: ["green"],                2: ["red"],             1: ["blue"] },
    3:  { 3: ["green", "blue"],        2: ["red"],             1: [] },
    4:  { 3: ["green"],                2: ["red", "blue"],     1: [] },
    5:  { 3: ["red", "green"],         2: ["blue"],            1: [] },
    6:  { 3: ["blue"],                 2: ["red", "green"],    1: [] },
    7:  { 3: ["red", "blue"],          2: [],                  1: ["green"] },
    8:  { 3: [],                       2: ["red", "blue"],     1: ["green"] },
    9:  { 3: ["red", "green", "blue"], 2: [],                  1: [] },
    10: { 3: ["red", "blue", "green"], 2: [],                  1: [] },
    11: { 3: ["blue", "green"],        2: ["red"],             1: [] },
    12: { 3: ["blue"],                 2: ["red"],             1: ["green"] }
};

// ---------- สถานะ ----------
let pegs = startPosition();
let selectedPeg = null;
let moveCount = 0;
let moveLog = [];                 // เช่น ["ด-1", "ข-2"]

let currentItem = null;           // 0 = ตัวอย่าง, 1-12 = ข้อทดสอบ
let trialActive = false;

// กติกาใส่ลูกบอลเกินความจุ: แก้ได้ 1 ครั้งต่อการทดสอบทั้งครั้ง (คู่มือ 5.4.4 และ 5.5.2)
let overCapacityCorrectionUsed = false;
let correctionInAttempt = false;  // ครั้งลองนี้ใช้สิทธิ์แก้แล้ว
let violationInAttempt = false;   // ครั้งลองนี้ทำผิดซ้ำ -> ไม่ผ่าน

// เวลา (วินาที)
let targetShownTime = null;
let firstMoveTime = null;         // เวลาที่ลูกบอลลูกแรกพ้นจากเสา (คู่มือ 5.5.4)
let lastMoveTime = null;
let planningTime = null;
let executionTime = null;

let session = {};
let testResults = [];             // หนึ่งรายการต่อหนึ่งข้อ เก็บทุกครั้งที่ลองไว้ใน trials
let attempts = {};                // จำนวนครั้งที่เริ่มแต่ละข้อ (ครูกดย้อนกลับ/ทำใหม่)

const $ = id => document.getElementById(id);
function resultOf(n) { return testResults.find(r => r.item === n); }
function setMessage(text) { $("message").textContent = text; }

// =====================================================
// เข้าสู่ระบบ / เริ่มทดสอบ
// =====================================================
window.addEventListener("load", () => {
    $("testDate").value = new Date().toLocaleDateString("en-CA");   // yyyy-mm-dd
    refreshBackupButtons();
    preloadImages();
    syncSheet();
    window.addEventListener("online", syncSheet);
    $("summaryNote").addEventListener("change", () => {
        session.note = $("summaryNote").value.trim();
        saveBackup();
    });
    // เตือนก่อนรีเฟรช/ปิดแท็บระหว่างทดสอบ
    window.addEventListener("beforeunload", e => {
        if (!$("testScreen").hidden) { e.preventDefault(); e.returnValue = ""; }
    });
    // กด Enter ในหน้ากรอกข้อมูล = เริ่มทดสอบ
    $("loginScreen").addEventListener("keydown", e => {
        if (e.key === "Enter" && e.target.tagName === "INPUT") startTest();
    });
    $("targetImage").onerror = () => {
        setMessage("ไม่พบไฟล์ภาพเป้าหมาย: " + $("targetImage").getAttribute("src"));
    };
    renderBoard();
    setupExaminerPanel();
});

// ---------- แผงผู้ทดสอบ (ซ่อนจากนักเรียน) ----------
function openExaminerPanel() { $("examinerPanel").hidden = false; }
function closeExaminerPanel() { $("examinerPanel").hidden = true; }
function toggleExaminerPanel() { $("examinerPanel").hidden = !$("examinerPanel").hidden; }

function setupExaminerPanel() {
    // กดค้างปุ่มมุมขวาล่าง 1 วินาที = เปิด/ปิดแผง (กดแตะเฉย ๆ ไม่ทำอะไร)
    const btn = $("examinerToggle");
    let timer = null;
    const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
    btn.addEventListener("pointerdown", () => {
        cancel();
        timer = setTimeout(() => { timer = null; toggleExaminerPanel(); }, 1000);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(ev =>
        btn.addEventListener(ev, cancel));

    // คีย์ลัดสำหรับคอมพิวเตอร์: Alt+E
    document.addEventListener("keydown", e => {
        if (e.altKey && e.code === "KeyE") {
            e.preventDefault();
            if (!$("testScreen").hidden) toggleExaminerPanel();
        }
    });
}

function startTest() {
    const code = $("studentCode").value.trim();
    if (code === "") {
        $("loginError").textContent = "กรุณากรอกรหัสนักเรียน";
        return;
    }
    $("loginError").textContent = "";

    const old = readBackup();
    if (old && old.results.length && !old.exported) {
        if (!confirm("ยังมีผลของรหัส " + old.session.studentCode + " ที่ยังไม่ได้ดาวน์โหลด\nกด ตกลง เพื่อดาวน์โหลดแล้วเริ่มรอบใหม่")) return;
        exportCsv(old);
    }
    $("summaryNote").value = "";

    session = {
        id: newId(),
        studentCode: code,
        classRoom: $("classRoom").value.trim(),
        studentNo: $("studentNo").value.trim(),
        testDate: $("testDate").value,
        measurement: $("measurement").value,
        examiner: $("examiner").value.trim(),
        note: ""
    };

    testResults = [];
    attempts = {};
    $("progressBar").style.width = "0";
    $("studentScreen").hidden = true;
    overCapacityCorrectionUsed = false;
    currentItem = null;
    trialActive = false;

    $("showCode").textContent = code;
    $("loginScreen").hidden = true;
    $("summaryScreen").hidden = true;
    $("testScreen").hidden = false;

    $("startButtons").hidden = false;
    $("nextItemButton").hidden = true;
    showStudentNext(false);
    $("currentItemDisplay").textContent = "-";
    $("requiredMovesDisplay").textContent = "-";
    $("targetImage").src = "images/example.png";

    pegs = startPosition();
    selectedPeg = null;
    moveCount = 0;
    renderBoard();
    setMessage("รอครูให้เริ่ม");
    openExaminerPanel();        // ผู้ทดสอบกดเริ่มข้อ แล้วแผงจะซ่อนเองเมื่อเริ่มข้อ
}

// =====================================================
// กระดาน
// =====================================================
function renderBoard() {
    [1, 2, 3].forEach(number => {
        const peg = $("peg" + number);
        peg.innerHTML = "";

        pegs[number].forEach((color, index) => {
            const ball = document.createElement("div");
            ball.className = "ball " + color;

            const isTop = index === pegs[number].length - 1;
            if (isTop && selectedPeg === number) {
                ball.classList.add("selected");
            }
            peg.appendChild(ball);
        });
    });

    $("moveCount").textContent = moveCount;
}

function resetBoard() {
    pegs = startPosition();
    selectedPeg = null;
    moveCount = 0;
    moveLog = [];
    correctionInAttempt = false;
    violationInAttempt = false;

    // เริ่มจับเวลาตั้งแต่แสดงภาพ
    targetShownTime = Date.now();
    firstMoveTime = null;
    lastMoveTime = null;
    planningTime = null;
    executionTime = null;

    renderBoard();
}

// คลิกที่เสา: ถ้ายังไม่ได้เลือก = หยิบลูกบอลบนสุด / ถ้าเลือกแล้ว = วางลง
function pegClick(number) {
    if (!trialActive) {
        setMessage("กรุณากดเริ่มข้อทดสอบก่อน");
        return;
    }

    if (selectedPeg === null) {
        if (pegs[number].length === 0) return;

        // ลูกบอลลูกแรกพ้นจากเสา = เริ่มย้าย (คู่มือ 5.5.4)
        if (firstMoveTime === null) {
            firstMoveTime = Date.now();
            planningTime = (firstMoveTime - targetShownTime) / 1000;
        }

        selectedPeg = number;
        setMessage("เลือกลูกบอลแล้ว กรุณาเลือกเสาปลายทาง");
        renderBoard();
        return;
    }

    // คลิกเสาเดิมซ้ำ = วางกลับที่เดิม ไม่นับเป็นการย้าย (คู่มือ 5.4.1)
    if (selectedPeg === number) {
        selectedPeg = null;
        setMessage("วางลูกบอลกลับที่เดิม");
        renderBoard();
        return;
    }

    placeBall(number);
}

function placeBall(destination) {

    // เสาเต็ม
    if (pegs[destination].length >= capacity[destination]) {
        if (currentItem !== 0) {                       // ข้อตัวอย่างไม่คิดผิดกติกา
            if (!overCapacityCorrectionUsed) {
                overCapacityCorrectionUsed = true;     // แก้ได้ 1 ครั้งต่อการทดสอบทั้งครั้ง
                correctionInAttempt = true;
            } else {
                violationInAttempt = true;             // ผิดซ้ำ -> การลองนี้ไม่ผ่าน (ตัดสินตอนจบ)
            }
        }
        // ข้อความเหมือนกันทุกครั้ง ไม่บอกนักเรียนว่าผิดซ้ำ (คู่มือ 5.4.2)
        setMessage("เสานี้เต็มแล้ว กรุณาเลือกเสาอื่น");
        return;                                        // ยังถือลูกบอลอยู่
    }

    const ball = pegs[selectedPeg].pop();
    pegs[destination].push(ball);

    moveLog.push(CODE[ball] + "-" + destination);
    moveCount++;
    lastMoveTime = Date.now();
    selectedPeg = null;

    setMessage("ย้ายลูกบอลเรียบร้อย");
    renderBoard();

    checkCurrentTrial();
}

// =====================================================
// เริ่มข้อ / ตรวจผล
// =====================================================
function startItem(n) {
    currentItem = n;
    trialActive = true;
    const done = resultOf(n);
    const trialNo = done ? done.trials.length + 1 : 1;
    if (trialNo === 1) attempts[n] = (attempts[n] || 0) + 1;
    saveBackup();

    $("startButtons").hidden = true;
    $("nextItemButton").hidden = true;
    showStudentNext(false);
    closeExaminerPanel();       // นักเรียนไม่เห็นเวลา/จำนวนที่ย้าย/ปุ่มควบคุม

    const imageName = n === 0 ? "example" : "item-" + String(n).padStart(2, "0");
    $("targetImage").src = "images/" + imageName + ".png";

    $("currentItemDisplay").textContent = n === 0 ? "ตัวอย่าง" : n;
    $("requiredMovesDisplay").textContent = itemMoveRequirements[n] + " ครั้ง";
    $("planningDisplay").textContent = "-";
    $("executionDisplay").textContent = "-";

    $("trialDisplay").textContent = n === 0 ? "-" : trialNo + "/" + MAX_TRIALS;

    $("progressBar").style.width = (n / LAST_ITEM * 100) + "%";

    resetBoard();
    setMessage((trialNo > 1 ? "ลองอีกครั้ง " : "") +
        "ทำให้เหมือนภาพนี้ โดยย้าย " + itemMoveRequirements[n] + " ครั้ง");
}

function startExample() { startItem(0); }
function startFirstItem() { startItem(1); }

// ข้อที่ยังไม่จบ = ลองครั้งต่อไป / ข้อที่จบแล้ว = ข้อถัดไป
function startNextItem() {
    const r = resultOf(currentItem);
    if (r && !r.done) {
        startItem(currentItem);
    } else if (currentItem >= LAST_ITEM) {
        showStudentResult();
    } else {
        startItem(currentItem + 1);
    }
}

function checkCurrentTrial() {
    if (currentItem === null || !trialActive) return;

    const target = targetConfigurations[currentItem];
    const matched = [1, 2, 3].every(n =>
        JSON.stringify(pegs[n]) === JSON.stringify(target[n])
    );

    // การลองจบเมื่อจัดได้เหมือนภาพ (ย้ายเกินก็จบแต่ไม่ผ่าน) หรือครูกดยุติการลอง
    if (matched) {
        finishTrial(true);
    }
}

// ครูยุติการลองครั้งนี้ เมื่อนักเรียนแสดงว่ารู้แล้วว่าจะไม่สำเร็จ หรือหยุดย้าย (คู่มือ 5.4.3, 5.5.4)
function endTrial() {
    if (!trialActive || currentItem === 0) {
        alert("ไม่มีการลองข้อทดสอบที่กำลังดำเนินอยู่");
        return;
    }
    if (!confirm("ยุติการลองครั้งนี้ (ไม่ผ่าน) ใช่หรือไม่?")) return;
    finishTrial(false);
}

// ข้ามทั้งข้อ: ได้ 0 คะแนน ไม่ลองต่อ
function skipItem() {
    const r = resultOf(currentItem);
    if (!trialActive && !(r && !r.done)) {
        alert("ไม่มีข้อที่กำลังดำเนินอยู่");
        return;
    }
    if (!confirm("ข้ามข้อนี้ทั้งข้อ (ได้ 0 คะแนน) ใช่หรือไม่?")) return;
    if (trialActive) {
        finishTrial(false, true);
    } else {
        r.done = true;
        r.skipped = true;
        saveBackup();
        showAfterTrial(false, true);
    }
}

function finishTrial(matched, skipped = false) {
    if (!trialActive) return;
    trialActive = false;
    selectedPeg = null;
    renderBoard();

    const required = itemMoveRequirements[currentItem];
    const passed = !skipped && matched && moveCount === required && !violationInAttempt;

    // เวลา: เริ่มย้าย = วินาทีที่ผ่านไปก่อนหยิบลูกแรก (วางแผน) / เสร็จ = นับจากหยิบลูกแรกจนย้ายครั้งสุดท้ายเสร็จ
    const planning = firstMoveTime === null ? null : planningTime;
    const execution = lastMoveTime === null ? null : (lastMoveTime - firstMoveTime) / 1000;
    const finish = lastMoveTime === null ? null : (lastMoveTime - firstMoveTime) / 1000;
    $("planningDisplay").textContent = planning === null ? "-" : planning.toFixed(2);
    $("executionDisplay").textContent = execution === null ? "-" : execution.toFixed(2);

    let done = true;                                   // ข้อตัวอย่างจบเลย ไม่เก็บคะแนน
    if (currentItem !== 0) {
        let r = resultOf(currentItem);
        if (!r) {
            // เวลาบันทึกเฉพาะการลองครั้งที่ 1
            r = {
                item: currentItem, required: required, trials: [],
                score: 0, done: false, skipped: false,
                planningTime: planning, executionTime: execution, finishTime: finish,
                redoCount: attempts[currentItem] - 1
            };
            testResults.push(r);
        }
        r.trials.push({
            moveSequence: moveLog.join("/"),
            moveCount: moveCount,
            matched: matched,
            passed: passed,
            overCapacityCorrection: correctionInAttempt,
            ruleViolation: violationInAttempt
        });
        if (passed) r.score = scoreFor(r.trials.length);
        r.skipped = skipped;
        r.done = passed || skipped || r.trials.length >= MAX_TRIALS;
        done = r.done;
        saveBackup();
    }

    showAfterTrial(passed || (currentItem === 0 && matched), done);
}

function showAfterTrial(passed, done) {
    const nextTrial = done ? 0 : resultOf(currentItem).trials.length + 1;
    $("nextItemButton").textContent =
        !done ? "ลองครั้งที่ " + nextTrial :
        currentItem === 0 ? "เริ่มข้อ 1" :
        currentItem === LAST_ITEM ? "⭐ ให้นักเรียนดูผล" : "ข้อถัดไป";
    $("nextItemButton").hidden = false;

    $("studentNextButton").textContent =
        done && currentItem === LAST_ITEM ? "⭐ ดูผลของหนู" :
        !done ? "ลองอีกครั้ง ▶" :
        (passed ? "ทำได้แล้ว! " : "") + (currentItem === 0 ? "เริ่มข้อ 1 ▶" : "ไปข้อต่อไป ▶");
    showStudentNext(true);
}

// สลับระหว่างข้อความกับปุ่มของนักเรียน
function showStudentNext(show) {
    $("studentNextButton").hidden = !show;
    $("message").hidden = show;
}

// =====================================================
// ปุ่มย้อนกลับของครู
// =====================================================
// เริ่มข้อ n ใหม่: ลบผลของข้อ n และข้อหลังจากนั้น แล้วคืนสิทธิ์แก้กติกาที่ใช้ไปในข้อเหล่านั้น
function redoFrom(n, question) {
    if (!confirm(question)) return;
    const removed = testResults.filter(r => r.item >= n);
    if ((trialActive && correctionInAttempt) || removed.some(r => r.trials.some(t => t.overCapacityCorrection))) {
        overCapacityCorrectionUsed = false;
    }
    testResults = testResults.filter(r => r.item < n);
    saveBackup();
    startItem(n);
}

function restartItem() {
    if (currentItem === null) { alert("ยังไม่ได้เริ่มข้อใด"); return; }
    redoFrom(currentItem, "ทำข้อนี้ใหม่ตั้งแต่การลองครั้งที่ 1 ใช่หรือไม่? ผลเดิมของข้อนี้จะถูกลบ");
}

function goPreviousItem() {
    if (currentItem === null || currentItem === 0) { alert("ไม่มีข้อก่อนหน้า"); return; }
    const n = currentItem - 1;
    const name = n === 0 ? "ข้อตัวอย่าง" : "ข้อ " + n;
    redoFrom(n, "ย้อนกลับไป" + name + " ใช่หรือไม่? ผลตั้งแต่ข้อนี้เป็นต้นไปจะถูกลบ");
}

function goToLogin() {
    if (!confirm("กลับหน้ากรอกข้อมูลใช่หรือไม่? การทดสอบรอบนี้จะจบ (ถ้ามีผลที่บันทึกแล้ว ระบบจะดาวน์โหลด CSV ให้)")) return;
    if (testResults.length) exportCsv({ session: session, results: testResults });
    showLogin();
}

function showLogin() {
    $("studentScreen").hidden = true;
    trialActive = false;
    closeExaminerPanel();
    $("testScreen").hidden = true;
    $("summaryScreen").hidden = true;
    $("loginScreen").hidden = false;
    refreshBackupButtons();
}

// จากหน้าสรุปผล: บันทึกให้ก่อนถ้ายังไม่ได้ดาวน์โหลด แล้วเตรียมกรอกคนต่อไป
function nextStudent() {
    const data = readBackup();
    const noteChanged = $("summaryNote").value.trim() !== session.note;
    if (testResults.length && (!data || !data.exported || noteChanged)) downloadCsv();
    $("studentCode").value = "";
    $("studentNo").value = "";
    showLogin();
    $("studentCode").focus();
}

function backToTest() {
    $("studentScreen").hidden = true;
    $("summaryScreen").hidden = true;
    $("testScreen").hidden = false;
    openExaminerPanel();
}

// =====================================================
// สรุปผล / ส่งออก
// =====================================================
function summarize(results) {
    let main = 0, within60 = 0, total = 0;
    results.forEach(r => {
        total += r.score;
        if (r.score === MAX_TRIALS) {
            main++;
            if (r.finishTime !== null && r.finishTime <= TIME_LIMIT) within60++;
        }
    });
    return { main, within60, total };
}

// หน้าผลของนักเรียน: แสดงเฉพาะของคนที่เพิ่งทดสอบบนเครื่องนี้
function showStudentResult() {
    trialActive = false;
    closeExaminerPanel();
    $("testScreen").hidden = true;
    $("summaryScreen").hidden = true;
    $("studentScreen").hidden = false;

    const s = summarize(testResults);
    $("starTotal").textContent = s.total;
    $("firstTotal").textContent = s.main;
    const grid = $("starGrid");
    grid.innerHTML = "";
    for (let n = 1; n <= LAST_ITEM; n++) {
        const r = resultOf(n);
        const cell = document.createElement("div");
        const stars = document.createElement("span");
        stars.textContent = r && r.score ? "⭐".repeat(r.score) : "💪";
        cell.append("ข้อ " + n, stars);
        grid.appendChild(cell);
    }
    syncSheet();
}

function showSummary() {
    trialActive = false;
    $("studentScreen").hidden = true;
    $("testScreen").hidden = true;
    $("summaryScreen").hidden = false;

    const s = summarize(testResults);
    $("mainScore").textContent = s.main;
    $("totalScore").textContent = s.total;
    $("within60Score").textContent = s.within60;

    const tbody = $("summaryBody");
    tbody.innerHTML = "";

    const trialText = t => t ? (t.passed ? "✔ " : "✘ ") + (t.moveSequence || "ไม่ได้ย้าย") : "-";
    const time = v => v === null || v === undefined ? "-" : v.toFixed(2);

    for (let n = 1; n <= LAST_ITEM; n++) {
        const r = resultOf(n);

        const tr = document.createElement("tr");
        const cells = [
            n,
            itemMoveRequirements[n],
            trialText(r && r.trials[0]),
            trialText(r && r.trials[1]),
            trialText(r && r.trials[2]),
            r ? r.score : 0,
            r ? time(r.planningTime) : "-",
            r ? time(r.finishTime) : "-"
        ];
        cells.forEach(c => {
            const td = document.createElement("td");
            td.textContent = c;
            tr.appendChild(td);
        });
        // สีแถวตามคะแนน (ใช้แสดงผลเท่านั้น)
        if (r) tr.className = "score-" + r.score;
        tbody.appendChild(tr);
    }
}

function csvCell(v) {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function fmt(v) { return v === null || v === undefined ? "" : v.toFixed(2); }

function exportCsv(data) {
    const sess = data.session;
    const results = data.results;
    const s = summarize(results);

    // หนึ่งแถวต่อหนึ่งครั้งที่ลอง
    const header = [
        "student_code", "class", "student_no", "date", "measurement", "examiner",
        "item", "required_moves", "trial", "move_sequence", "move_count",
        "matched", "passed", "over_capacity_correction", "rule_violation",
        "item_score", "item_skipped", "item_completed",
        "trial1_planning_time_s", "trial1_execution_time_s", "trial1_finish_time_s",
        "main_score_first_trial", "total_score", "first_trial_within_60s", "note", "redo_count"
    ];

    const lines = [header.join(",")];
    results.forEach(r => {
        r.trials.forEach((t, i) => {
            lines.push([
                sess.studentCode, sess.classRoom, sess.studentNo, sess.testDate,
                sess.measurement, sess.examiner,
                r.item, r.required, i + 1, t.moveSequence, t.moveCount,
                t.matched ? 1 : 0, t.passed ? 1 : 0,
                t.overCapacityCorrection ? 1 : 0, t.ruleViolation ? 1 : 0,
                r.score, r.skipped ? 1 : 0, r.done ? 1 : 0,
                fmt(r.planningTime), fmt(r.executionTime), fmt(r.finishTime),
                s.main, s.total, s.within60, sess.note, r.redoCount || 0
            ].map(csvCell).join(","));
        });
    });

    // \uFEFF ให้ Excel อ่านภาษาไทยได้ถูกต้อง
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")],
                          { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "TOL_" + sess.studentCode + "_" + (sess.measurement || "") + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    markExported(sess);
}

function downloadCsv() {
    session.note = $("summaryNote") ? $("summaryNote").value.trim() : session.note;
    saveBackup();
    exportCsv({ session: session, results: testResults });
}

// ปุ่มดาวน์โหลดระหว่างทดสอบ (กันข้อมูลหายถ้าเครื่องค้าง)
function downloadProgress() {
    if (testResults.length === 0) {
        setMessage("ยังไม่มีข้อมูลที่บันทึก");
        return;
    }
    exportCsv({ session: session, results: testResults });
}

// ---------- สำรองข้อมูลใน localStorage ----------
function writeBackup(data) {
    try {
        localStorage.setItem("tol_backup_v2", JSON.stringify(data));
    } catch (e) { /* ใช้งานต่อได้ แต่จะไม่มีสำรอง */ }
}

function saveBackup() {
    queueSheet();
    writeBackup({
        session: session,
        results: testResults,
        attempts: attempts,
        correctionUsed: overCapacityCorrectionUsed,
        currentItem: currentItem,
        exported: false
    });
    syncSheet();
}

function markExported(sess) {
    const data = readBackup();
    if (data && data.session.studentCode === sess.studentCode &&
        data.session.measurement === sess.measurement) {
        data.exported = true;
        data.session.note = sess.note;
        writeBackup(data);
    }
}

function readBackup() {
    try {
        const data = JSON.parse(localStorage.getItem("tol_backup_v2"));
        return data && data.session && Array.isArray(data.results) ? data : null;
    } catch (e) {
        return null;
    }
}

// ข้อที่ต้องทำต่อ (null = ไม่มีรอบที่ค้าง)
function pendingItem(data) {
    if (!data || data.currentItem === null || data.currentItem === undefined) return null;
    const done = data.results.some(r => r.item === data.currentItem && r.done);
    const n = done ? data.currentItem + 1 : data.currentItem;
    return n <= LAST_ITEM ? n : null;
}

function refreshBackupButtons() {
    const data = readBackup();
    const n = pendingItem(data);
    $("recoverButton").hidden = !(data && data.results.length);
    $("resumeButton").hidden = n === null;
    if (n !== null) {
        $("resumeButton").textContent = "ทำต่อ: รหัส " + data.session.studentCode +
            (n === 0 ? " (ข้อตัวอย่าง)" : " (ข้อ " + n + ")");
    }
}

// ทำต่อจากที่ค้างไว้ เช่น หลังรีเฟรชหรือเครื่องดับ ข้อที่ค้างจะเริ่มใหม่และนับใน redo_count
function resumeTest() {
    const data = readBackup();
    const n = pendingItem(data);
    if (n === null) return;

    session = data.session;
    testResults = data.results;
    attempts = data.attempts || {};
    overCapacityCorrectionUsed = !!data.correctionUsed;
    const partial = resultOf(n);                       // ข้อที่ลองไปแล้วบางครั้ง
    currentItem = n === 0 ? null : (partial ? n : n - 1);
    trialActive = false;

    $("summaryNote").value = session.note || "";
    $("showCode").textContent = session.studentCode;
    $("loginScreen").hidden = true;
    $("testScreen").hidden = false;
    $("startButtons").hidden = n !== 0;
    $("nextItemButton").hidden = n === 0;
    $("nextItemButton").textContent = partial ?
        "ข้อ " + n + ": ลองครั้งที่ " + (partial.trials.length + 1) : "เริ่มข้อ " + n;
    showStudentNext(false);
    $("currentItemDisplay").textContent = "-";
    $("requiredMovesDisplay").textContent = "-";
    $("targetImage").src = "images/example.png";
    pegs = startPosition();
    selectedPeg = null;
    moveCount = 0;
    renderBoard();
    setMessage("รอครูให้เริ่ม");
    openExaminerPanel();
}

function recoverBackup() {
    const data = readBackup();
    if (data) exportCsv(data);
}

// โหลดภาพไว้ล่วงหน้า เพื่อให้เวลาเริ่มนับตอนภาพแสดงจริง
function preloadImages() {
    for (let n = 0; n <= LAST_ITEM; n++) {
        new Image().src = "images/" + (n === 0 ? "example" : "item-" + String(n).padStart(2, "0")) + ".png";
    }
}

// =====================================================
// บันทึกลง Google Sheet
// ส่งข้อมูลทั้งรอบของนักเรียนหนึ่งคน (Sheet เขียนทับรอบเดิมตาม id จึงไม่ซ้ำ)
// ถ้าส่งไม่ได้ จะเก็บในคิวบนเครื่องแล้วส่งใหม่ภายหลัง
// =====================================================
let syncing = false;

function newId() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function readQueue() {
    try { return JSON.parse(localStorage.getItem("tol_queue")) || {}; }
    catch (e) { return {}; }
}

function writeQueue(q) {
    try { localStorage.setItem("tol_queue", JSON.stringify(q)); } catch (e) { /* ไม่มีที่เก็บ */ }
}

function queueSheet() {
    if (!session.studentCode) return;
    if (!session.id) session.id = newId();
    const s = summarize(testResults);
    const q = readQueue();
    q[session.id] = {
        stamp: newId(),
        session: session,
        summary: {
            main: s.main, total: s.total, within60: s.within60,
            itemsDone: testResults.filter(r => r.done).length
        },
        trials: testResults.flatMap(r => r.trials.map((t, i) => ({
            item: r.item, required: r.required, trial: i + 1,
            moves: t.moveSequence, moveCount: t.moveCount,
            passed: t.passed ? 1 : 0, correction: t.overCapacityCorrection ? 1 : 0,
            violation: t.ruleViolation ? 1 : 0, score: r.score, skipped: r.skipped ? 1 : 0,
            planning: r.planningTime, execution: r.executionTime, finish: r.finishTime,
            redo: r.redoCount || 0
        })))
    };
    writeQueue(q);
}

function showSync(text, color) {
    document.querySelectorAll(".sync-status").forEach(el => {
        el.textContent = text;
        el.style.color = color;
    });
}

async function syncSheet() {
    const url = typeof SHEET_URL === "string" ? SHEET_URL.trim() : "";
    if (!url) {
        showSync("⚠ ยังไม่ได้เชื่อม Google Sheet (ใส่ลิงก์ใน config.js)", "#9a6700");
        return;
    }
    if (syncing) return;
    syncing = true;
    try {
        let ids = Object.keys(readQueue());
        while (ids.length) {
            const id = ids[0];
            const data = readQueue()[id];
            showSync("⏳ กำลังบันทึกลง Google Sheet...", "#4f6fe0");
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: JSON.stringify(data)
            });
            const reply = await res.json();
            if (!reply.ok) throw new Error(reply.error);

            // ลบออกจากคิวเฉพาะเมื่อไม่มีข้อมูลใหม่กว่าเข้ามาระหว่างส่ง
            const q = readQueue();
            if (q[id] && q[id].stamp === data.stamp) {
                delete q[id];
                writeQueue(q);
                markExported(data.session);
            }
            ids = Object.keys(q);
        }
        showSync("✅ บันทึกลง Google Sheet แล้ว", "#1f8a4c");
    } catch (e) {
        showSync("❌ ยังส่งไม่สำเร็จ ข้อมูลอยู่ในเครื่อง จะส่งใหม่ภายหลัง", "#b3261e");
    } finally {
        syncing = false;
    }
}