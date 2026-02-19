// 🔴 1. ใส่ Config Firebase ของคุณ 🔴
const firebaseConfig = {
    apiKey: "AIzaSyBUYB8C26NTwl3-V4f0d-sZsWtZHNPDNzY",
    authDomain: "jinxo-online.firebaseapp.com",
    databaseURL: "https://jinxo-online-default-rtdb.firebaseio.com",
    projectId: "jinxo-online",
    storageBucket: "jinxo-online.firebasestorage.app",
    messagingSenderId: "639650925103",
    appId: "1:639650925103:web:b2b0540cd88cd2b42894da"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

let roomCode = "";
let myName = "";
let myAnswers = ["", "", "", "", "", "", "", "", ""];
let totalPlayersCount = 1;
let currentRound = 1;
let gameTopic = "";

// ================= คลังคำถาม (สุ่มเอาไปใช้) =================
const topicBank = [
    "สิ่งที่ต้องมีในตู้เย็น", "เมนูอาหารตามสั่งยอดฮิต", "ของที่ต้องพกไปทะเล",
    "ยี่ห้อรถยนต์ที่เห็นบ่อยสุด", "แอปพลิเคชันที่ขาดไม่ได้", "ผลไม้สีแดง",
    "สัตว์เลี้ยงยอดฮิต", "คำอุทานเวลาตกใจ", "สถานที่ออกเดทแรก", 
    "ของที่มักจะหายบ่อยๆ", "อาชีพในฝันตอนเด็ก", "เหตุผลที่มาสาย",
    "สัตว์ที่เจอในสวนสัตว์", "ขนมกินเล่นในร้านสะดวกซื้อ", "ของที่เห็นแล้วนึกถึงแฟนเก่า",
    "คำที่ขึ้นต้นด้วยตัว ก.", "วงดนตรีไทยที่ชอบ", "สถานที่ท่องเที่ยวในไทย"
];

function getRandomTopic() {
    return topicBank[Math.floor(Math.random() * topicBank.length)];
}

// ================= ฟังก์ชันตัวช่วย =================
function showScreen(screenId) {
    document.getElementById("screen-login").classList.add("hidden");
    document.getElementById("screen-lobby").classList.add("hidden");
    document.getElementById("screen-topic-vote").classList.add("hidden");
    document.getElementById("screen-write").classList.add("hidden");
    document.getElementById("screen-reveal").classList.add("hidden");
    document.getElementById(screenId).classList.remove("hidden");
}

function resetRoom() {
    if(confirm("หัวหน้าห้อง: ต้องการล้างข้อมูลและเริ่มเล่นรอบใหม่ใช่ไหม?")) {
        db.ref(`rooms/${roomCode}`).update({
            state: "lobby", currentRound: 1, activeCheck: null, turnOrder: null, 
            currentTurnIndex: 0, currentTopic: null, topicVotes: null, roundTopics: null
        });
        db.ref(`rooms/${roomCode}/players`).once('value').then(snap => {
            let players = snap.val();
            let updates = {};
            for(let p in players) {
                updates[`rooms/${roomCode}/players/${p}/ready`] = false;
                updates[`rooms/${roomCode}/players/${p}/answers`] = ["", "", "", "", "", "", "", "", ""];
                updates[`rooms/${roomCode}/players/${p}/scores`] = null;
            }
            db.ref().update(updates);
        });
    }
}

// ================= หน้า 1 & Lobby =================
function joinRoom() {
    roomCode = document.getElementById("input-room").value.trim().toUpperCase();
    myName = document.getElementById("input-name").value.trim();
    if (!roomCode || !myName) return alert("กรุณาใส่ข้อมูลให้ครบ!");

    db.ref(`rooms/${roomCode}/online_players`).once('value').then(snap => {
        if (!snap.exists()) {
            db.ref(`rooms/${roomCode}`).remove().then(() => initPlayerSession());
        } else {
            initPlayerSession();
        }
    });
}

function initPlayerSession() {
    showScreen("screen-lobby");
    document.getElementById("lobby-room").innerText = roomCode;

    let myOnlineRef = db.ref(`rooms/${roomCode}/online_players/${myName}`);
    myOnlineRef.set(true);
    myOnlineRef.onDisconnect().remove(); 

    db.ref(`rooms/${roomCode}`).once('value').then(snap => {
        let roomData = snap.val();
        if (!roomData || !roomData.host) {
            db.ref(`rooms/${roomCode}`).update({ state: "lobby", host: myName, currentRound: 1 });
        }
        db.ref(`rooms/${roomCode}/players/${myName}`).once('value').then(pSnap => {
            if(!pSnap.exists()) {
                db.ref(`rooms/${roomCode}/players/${myName}`).set({ ready: false, answers: ["", "", "", "", "", "", "", "", ""] });
            }
        });
    });

    db.ref(`rooms/${roomCode}/host`).on("value", (snapshot) => {
        let hostName = snapshot.val();
        if (hostName === myName) {
            document.getElementById("host-controls-lobby").classList.remove("hidden");
            document.getElementById("msg-waiting-host").classList.add("hidden");
            document.getElementById("btn-reset-reveal").classList.remove("hidden");
        } else {
            document.getElementById("host-controls-lobby").classList.add("hidden");
            document.getElementById("msg-waiting-host").classList.remove("hidden");
            document.getElementById("msg-waiting-host").innerText = `รอหัวหน้าห้อง (${hostName || "..."}) กดเริ่มเกม...`;
            document.getElementById("btn-reset-reveal").classList.add("hidden");
        }
    });

    db.ref(`rooms/${roomCode}/players`).on("value", (snapshot) => {
        let players = snapshot.val();
        if(players) {
            totalPlayersCount = Object.keys(players).length;
            let listHtml = "";
            for (let p in players) {
                db.ref(`rooms/${roomCode}/host`).once('value').then(hostSnap => {
                    if (p === hostSnap.val()) listHtml += `<li class="text-yellow-400">👑 ${p} (หัวหน้าห้อง)</li>`;
                    else listHtml += `<li>👤 ${p}</li>`;
                    document.getElementById("player-list").innerHTML = listHtml;
                });
            }
        }
    });

    // ฟังการเปลี่ยนหน้าจอหลัก
    db.ref(`rooms/${roomCode}/state`).on("value", (snapshot) => {
        let state = snapshot.val();
        if (state === "lobby") showScreen("screen-lobby");
        if (state === "topicVoting") startTopicVotingPhase();
        if (state === "writing") {
            db.ref(`rooms/${roomCode}/currentRound`).once('value').then(rSnap => {
                currentRound = rSnap.val() || 1;
                db.ref(`rooms/${roomCode}/players/${myName}/answers`).once('value').then(aSnap => {
                    myAnswers = aSnap.val() || ["", "", "", "", "", "", "", "", ""];
                    startWritingPhase();
                });
            });
        }
        if (state === "revealing") startRevealPhase();
    });

    db.ref(`rooms/${roomCode}/currentRound`).on("value", (snapshot) => {
        if(snapshot.exists()) {
            currentRound = snapshot.val();
            document.getElementById("topic-round-text").innerText = `โหวตหัวข้อสำหรับรอบที่ ${currentRound}`;
            db.ref(`rooms/${roomCode}/state`).once('value').then(sSnap => {
                if(sSnap.val() === "writing") {
                    db.ref(`rooms/${roomCode}/players/${myName}/answers`).once('value').then(aSnap => {
                        myAnswers = aSnap.val() || ["", "", "", "", "", "", "", "", ""];
                        startWritingPhase();
                    });
                }
            });
        }
    });
}

function startGame() {
    db.ref(`rooms/${roomCode}`).update({ 
        state: "topicVoting", 
        currentRound: 1,
        currentTopic: getRandomTopic(),
        topicVotes: null,
        roundTopics: null
    });
}

// ================= ระบบโหวตหัวข้อ =================
function startTopicVotingPhase() {
    showScreen("screen-topic-vote");
    document.getElementById("topic-room").innerText = roomCode;
    document.getElementById("topic-round-text").innerText = `โหวตหัวข้อสำหรับรอบที่ ${currentRound}`;
    document.getElementById("topic-vote-btns").classList.remove("hidden");
    document.getElementById("topic-vote-wait").classList.add("hidden");

    db.ref(`rooms/${roomCode}/currentTopic`).on("value", snap => {
        if(snap.exists()) {
            gameTopic = snap.val();
            document.getElementById("proposed-topic").innerText = gameTopic;
            document.getElementById("topic-vote-btns").classList.remove("hidden");
            document.getElementById("topic-vote-wait").classList.add("hidden");
        }
    });

    db.ref(`rooms/${roomCode}/topicVotes`).on("value", snap => {
        let votes = snap.val() || {};
        let count = Object.keys(votes).length;
        document.getElementById("topic-vote-count").innerText = count;
        document.getElementById("topic-total").innerText = totalPlayersCount;

        if(count === totalPlayersCount) {
            db.ref(`rooms/${roomCode}/host`).once("value").then(hostSnap => {
                if(hostSnap.val() === myName) calculateTopicVote(votes);
            });
        }
    });
}

function voteForTopic(choice) {
    db.ref(`rooms/${roomCode}/topicVotes/${myName}`).set(choice);
    document.getElementById("topic-vote-btns").classList.add("hidden");
    document.getElementById("topic-vote-wait").classList.remove("hidden");
}

function calculateTopicVote(votes) {
    let yesCount = 0;
    for (let p in votes) { if(votes[p] === "yes") yesCount++; }

    // ถ้าผ่าน ให้เซฟหัวข้อลงในคลังหัวข้อของรอบนั้นๆ แล้วไปหน้าเขียน
    if (yesCount >= (totalPlayersCount / 2)) {
        let updates = {};
        updates[`rooms/${roomCode}/state`] = "writing";
        updates[`rooms/${roomCode}/roundTopics/${currentRound}`] = gameTopic;
        db.ref().update(updates);
    } else {
        db.ref(`rooms/${roomCode}`).update({ 
            currentTopic: getRandomTopic(),
            topicVotes: null 
        });
    }
}

// ================= ระบบเขียน (ล็อกช่องอดีต/อนาคต) =================
function startWritingPhase() {
    showScreen("screen-write");
    document.getElementById("display-room").innerText = roomCode;
    document.getElementById("write-topic").innerText = gameTopic;
    document.getElementById("round-info").innerText = `รอบที่ ${currentRound} / 3`;
    document.getElementById("btn-submit").classList.remove("hidden");
    document.getElementById("wait-msg").classList.add("hidden");

    let writeBoard = document.getElementById("write-board");
    writeBoard.innerHTML = "";
    
    // คัดแยกช่วงของ Array ตามรอบ (0-2, 3-5, 6-8)
    let startIndex = (currentRound - 1) * 3;
    let endIndex = startIndex + 2;

    for (let i = 0; i < 9; i++) {
        let val = myAnswers[i] || "";
        
        if (i < startIndex) {
            // อดีต: เคยเขียนไปแล้ว (สีเทา และล็อก)
            writeBoard.innerHTML += `<input type="text" id="input-cell-${i}" value="${val}" disabled class="w-full h-20 text-center text-lg text-gray-400 bg-gray-700 rounded outline-none border border-gray-600 shadow-inner">`;
        } else if (i >= startIndex && i <= endIndex) {
            // ปัจจุบัน: รอบที่ต้องพิมพ์ (สีขาวสว่าง พิมพ์ได้)
            writeBoard.innerHTML += `<input type="text" id="input-cell-${i}" value="${val}" class="w-full h-20 text-center text-lg text-black bg-white rounded outline-none focus:ring-4 focus:ring-yellow-400 shadow-lg" placeholder="พิมพ์คำตอบ...">`;
        } else {
            // อนาคต: ยังไม่ถึงรอบ (สีมืด และล็อก)
            writeBoard.innerHTML += `<input type="text" id="input-cell-${i}" value="" disabled class="w-full h-20 text-center text-lg text-gray-600 bg-gray-900 rounded outline-none border border-gray-800" placeholder="รอรอบ ${Math.floor(i/3)+1}">`;
        }
    }
}

function submitBoard() {
    let tempAnswers = [...myAnswers]; 
    let startIndex = (currentRound - 1) * 3;
    let endIndex = startIndex + 2;
    let filledInThisRound = 0;

    // บันทึกเฉพาะช่องที่อยู่ในรอบนี้
    for (let i = startIndex; i <= endIndex; i++) {
        let val = document.getElementById(`input-cell-${i}`).value.trim();
        tempAnswers[i] = val;
        if (val !== "") filledInThisRound++;
    }

    if (filledInThisRound < 3) {
        return alert(`กรุณากรอกคำตอบให้ครบ 3 ช่องในรอบนี้!`);
    }

    myAnswers = tempAnswers;
    let initialScores = Array(9).fill("pending");

    db.ref(`rooms/${roomCode}/players/${myName}`).update({
        answers: myAnswers, scores: initialScores, ready: true
    }).then(() => {
        document.getElementById("btn-submit").classList.add("hidden");
        document.getElementById("wait-msg").classList.remove("hidden");
        checkAllPlayersReady();
    });
}

function checkAllPlayersReady() {
    db.ref(`rooms/${roomCode}/players`).once("value").then(snap => {
        let players = snap.val();
        let allReady = true;
        let playerNames = [];
        for (let p in players) {
            playerNames.push(p);
            if (!players[p].ready) allReady = false;
        }

        if (allReady && playerNames.length > 0) {
            if (currentRound < 3) {
                // เปลี่ยนรอบ และกลับไปโหวตหัวข้อใหม่
                let updates = {};
                updates[`rooms/${roomCode}/currentRound`] = currentRound + 1;
                updates[`rooms/${roomCode}/state`] = "topicVoting";
                updates[`rooms/${roomCode}/currentTopic`] = getRandomTopic();
                updates[`rooms/${roomCode}/topicVotes`] = null;
                for (let p in players) updates[`rooms/${roomCode}/players/${p}/ready`] = false;
                db.ref().update(updates);
            } else {
                // จบ 3 รอบ เข้าหน้าตรวจคะแนน
                db.ref(`rooms/${roomCode}`).update({
                    state: "revealing", turnOrder: playerNames, currentTurnIndex: 0, activeCheck: null
                });
            }
        }
    });
}

// ================= ระบบ Phase 2: กระดานเช็ก =================
function startRevealPhase() {
    showScreen("screen-reveal");
    document.getElementById("display-name").innerText = myName;
    
    // ดึงหัวข้อทั้ง 3 รอบมาแสดงเตือนความจำ
    db.ref(`rooms/${roomCode}/roundTopics`).once("value").then(tSnap => {
        let rTopics = tSnap.val() || {};
        document.getElementById("reveal-topic-1").innerText = rTopics[1] || "ไม่มีหัวข้อ";
        document.getElementById("reveal-topic-2").innerText = rTopics[2] || "ไม่มีหัวข้อ";
        document.getElementById("reveal-topic-3").innerText = rTopics[3] || "ไม่มีหัวข้อ";
    });
    
    db.ref(`rooms/${roomCode}/players/${myName}/answers`).once("value").then(snap => {
        myAnswers = snap.val() || ["", "", "", "", "", "", "", "", ""];
        let revealBoard = document.getElementById("reveal-board");
        revealBoard.innerHTML = "";
        for (let i = 0; i < 9; i++) {
            revealBoard.innerHTML += `
                <button id="btn-cell-${i}" onclick="clickMyCell(${i})" class="w-full h-24 flex flex-col items-center justify-center bg-gray-200 text-black text-lg font-bold rounded shadow transition hover:bg-white disabled:opacity-80 border-b-4 border-gray-400">
                    <span id="text-cell-${i}" class="truncate w-full px-1">${myAnswers[i] || "-"}</span>
                    <span id="icon-cell-${i}" class="text-2xl mt-1">⬜</span>
                </button>`;
        }
    });

    db.ref(`rooms/${roomCode}/currentTurnIndex`).on("value", (snap) => {
        db.ref(`rooms/${roomCode}/turnOrder`).once("value").then(tSnap => {
            let turnOrder = tSnap.val() || [];
            let cIndex = snap.val() || 0;
            let currentTurnName = turnOrder[cIndex];
            
            let turnDisp = document.getElementById("current-turn-name");
            if(currentTurnName === myName) {
                turnDisp.innerText = `คุณ (${myName})! เชิญตั้งคำถาม`;
                turnDisp.className = "font-bold text-green-400 text-xl animate-bounce inline-block";
            } else {
                turnDisp.innerText = currentTurnName;
                turnDisp.className = "font-bold text-yellow-300 text-xl";
            }
        });
    });

    db.ref(`rooms/${roomCode}/activeCheck`).on("value", (snapshot) => updateActionBox(snapshot.val()));
    db.ref(`rooms/${roomCode}/players/${myName}/scores`).on("value", (snapshot) => {
        if (snapshot.val()) updateMyBoardColors(snapshot.val());
    });
}

// ================= ฟังก์ชันยกมือ & ไม่ซ้ำ (เหมือนเดิม) =================
function clickMyCell(index) {
    if (myAnswers[index] === "") return;

    db.ref(`rooms/${roomCode}`).once("value").then(snap => {
        let room = snap.val();
        let currentTurnPlayer = room.turnOrder[room.currentTurnIndex];

        if (!room.activeCheck) {
            if (currentTurnPlayer !== myName) return alert(`ยังไม่ใช่ตาของคุณครับ!`);
            db.ref(`rooms/${roomCode}/activeCheck`).set({
                proposerName: myName, proposerIndex: index, word: myAnswers[index],
                phase: "claiming", claims: {}, noMatchVotes: {}
            });
        } 
        else if (room.activeCheck.phase === "claiming" && room.activeCheck.proposerName !== myName) {
            let updates = {};
            updates[`rooms/${roomCode}/activeCheck/claims/${myName}`] = { index: index, word: myAnswers[index], status: "pending" };
            updates[`rooms/${roomCode}/activeCheck/noMatchVotes/${myName}`] = null;
            db.ref().update(updates);
        }
    });
}

function voteNoMatch() {
    let updates = {};
    updates[`rooms/${roomCode}/activeCheck/noMatchVotes/${myName}`] = true;
    updates[`rooms/${roomCode}/activeCheck/claims/${myName}`] = null;
    db.ref().update(updates);
}

function cancelResponse() {
    let updates = {};
    updates[`rooms/${roomCode}/activeCheck/noMatchVotes/${myName}`] = null;
    updates[`rooms/${roomCode}/activeCheck/claims/${myName}`] = null;
    db.ref().update(updates);
}

// ================= หน้าจอ Action Box (รอเพื่อนโหวต) =================
function updateActionBox(activeCheck) {
    let box = document.getElementById("action-box");
    let actionText = document.getElementById("action-text");
    let actionBtns = document.getElementById("action-buttons");

    if (!activeCheck) {
        box.className = "bg-gray-800 border-2 border-gray-600 p-4 rounded-xl mb-4 text-center shadow-lg transition-colors duration-300";
        actionText.innerHTML = "รอคนที่เป็นคิว แตะเลือกคำเพื่อเริ่มถาม...";
        actionBtns.classList.add("hidden");
        return;
    }

    if (activeCheck.phase === "claiming") {
        box.className = "bg-blue-900 border-2 border-blue-400 p-4 rounded-xl mb-4 text-center shadow-lg transition-colors duration-300";
        let claimsCount = activeCheck.claims ? Object.keys(activeCheck.claims).length : 0;
        let noMatchCount = activeCheck.noMatchVotes ? Object.keys(activeCheck.noMatchVotes).length : 0;
        let totalResponded = claimsCount + noMatchCount;

        let claimsHtml = "";
        for (let p in activeCheck.claims) claimsHtml += `<br><span class="text-green-300">🙋 ${p} ชูคำว่า "${activeCheck.claims[p].word}"</span>`;

        if (activeCheck.proposerName === myName) {
            actionText.innerHTML = `คุณถาม: <b class="text-yellow-400">"${activeCheck.word}"</b><br>
                เพื่อนตอบแล้ว: ${totalResponded} / ${totalPlayersCount - 1} คน ${claimsHtml}`;
            
            if (totalResponded === totalPlayersCount - 1) {
                if (claimsCount === 0) {
                    actionBtns.innerHTML = `<button onclick="resolveNoClaims()" class="w-full bg-gray-500 hover:bg-gray-600 py-3 rounded font-bold text-white shadow">❌ ยืนยัน: ไม่มีใครซ้ำ (Unique)</button>`;
                } else {
                    actionBtns.innerHTML = `<button onclick="startVotingPhase()" class="w-full bg-yellow-500 hover:bg-yellow-600 text-black py-3 rounded font-bold shadow">⚖️ เพื่อนตอบครบแล้ว เริ่มเปิดโหวต!</button>`;
                }
            } else {
                actionBtns.innerHTML = `<p class="text-gray-300 animate-pulse text-sm">กำลังรอเพื่อนๆ ตัดสินใจ...</p>`;
                actionBtns.innerHTML += `<button onclick="forceProceedClaim()" class="w-full bg-gray-700 py-1 text-xs rounded mt-3 text-white">ข้ามการรอ (กรณีเพื่อนหลุด)</button>`;
            }
            actionBtns.innerHTML += `<button onclick="cancelActiveCheck()" class="w-full bg-red-500 hover:bg-red-600 mt-2 py-2 rounded font-bold text-white shadow">ยกเลิกคำถามนี้</button>`;

        } else {
            let myClaim = activeCheck.claims && activeCheck.claims[myName];
            let myNoMatch = activeCheck.noMatchVotes && activeCheck.noMatchVotes[myName];

            if (myClaim || myNoMatch) {
                actionText.innerHTML = myClaim 
                    ? `คุณชูคำว่า <b class="text-yellow-400">"${myClaim.word}"</b><br>รอเจ้าของเทิร์นดำเนินการ...`
                    : `คุณตอบว่า <b class="text-gray-400">"ไม่มีคำซ้ำ"</b><br>รอเพื่อนคนอื่นตรวจสอบ...`;
                actionBtns.innerHTML = `<button onclick="cancelResponse()" class="w-full bg-gray-600 hover:bg-gray-500 py-2 rounded font-bold text-white">🔄 เปลี่ยนใจ</button>`;
            } else {
                actionText.innerHTML = `<b>${activeCheck.proposerName}</b> ถาม: <b class="text-yellow-400">"${activeCheck.word}"</b><br>
                    <span class="text-sm">(แตะคำบนกระดานคุณเพื่อชูคำตอบ ถ้าความหมายซ้ำ)</span> ${claimsHtml}`;
                actionBtns.innerHTML = `<button onclick="voteNoMatch()" class="w-full bg-gray-600 hover:bg-gray-700 text-white py-3 rounded font-bold mt-2 shadow border border-gray-500">🤷‍♂️ กระดานฉันไม่มีคำไหนซ้ำเลย</button>`;
            }
        }
    } 
    else if (activeCheck.phase === "voting") {
        box.className = "bg-purple-900 border-2 border-purple-400 p-4 rounded-xl mb-4 text-center shadow-lg transition-colors duration-300";
        let cvp = activeCheck.currentVotingPlayer;
        let claimData = activeCheck.claims[cvp];
        let votes = activeCheck.votes || {};
        let voteCount = Object.keys(votes).length;

        actionText.innerHTML = `โหวต: คำว่า <b class="text-green-400">"${claimData.word}"</b> (ของ ${cvp})<br>ซ้ำกับ <b class="text-yellow-400">"${activeCheck.word}"</b> ไหม?<br><span class="text-sm text-gray-300">คนโหวตแล้ว: ${voteCount} / ${totalPlayersCount} คน</span>`;

        if (!votes[myName]) {
            actionBtns.innerHTML = `
                <div class="flex space-x-2">
                    <button onclick="castVote('yes')" class="w-1/2 bg-green-500 hover:bg-green-600 py-3 rounded text-white font-bold text-lg">✅ ผ่าน (ซ้ำ)</button>
                    <button onclick="castVote('no')" class="w-1/2 bg-red-500 hover:bg-red-600 py-3 rounded text-white font-bold text-lg">❌ ไม่ผ่าน</button>
                </div>
            `;
        } else {
            actionBtns.innerHTML = `<p class="text-yellow-300 font-bold animate-pulse">คุณโหวตแล้ว รอเพื่อน...</p>`;
            db.ref(`rooms/${roomCode}/host`).once('value').then(snap => {
                if(snap.val() === myName) {
                    actionBtns.innerHTML += `<button onclick="forceTally()" class="mt-2 text-xs bg-gray-600 py-1 px-2 rounded w-full">บังคับสรุปผลโหวต (สิทธิ์หัวหน้า)</button>`;
                }
            });
        }

        if (activeCheck.proposerName === myName && voteCount === totalPlayersCount) {
            tallyVote(activeCheck);
        }
    }
    actionBtns.classList.remove("hidden");
}

function cancelActiveCheck() { db.ref(`rooms/${roomCode}/activeCheck`).remove(); }

function forceProceedClaim() {
    db.ref(`rooms/${roomCode}/activeCheck`).once('value').then(snap => {
        let ac = snap.val();
        let claimsCount = ac.claims ? Object.keys(ac.claims).length : 0;
        if (claimsCount === 0) resolveNoClaims();
        else startVotingPhase();
    });
}

function startVotingPhase() {
    db.ref(`rooms/${roomCode}/activeCheck`).once('value').then(snap => {
        let ac = snap.val();
        let firstClaimer = Object.keys(ac.claims)[0];
        db.ref(`rooms/${roomCode}/activeCheck`).update({ phase: "voting", currentVotingPlayer: firstClaimer, votes: null });
    });
}

function castVote(voteType) {
    db.ref(`rooms/${roomCode}/activeCheck/votes/${myName}`).set(voteType);
}

function forceTally() {
    db.ref(`rooms/${roomCode}/activeCheck`).once('value').then(snap => tallyVote(snap.val()));
}

function tallyVote(activeCheck) {
    let votes = activeCheck.votes || {};
    let yes = 0, no = 0;
    for(let v in votes) { if(votes[v] === "yes") yes++; else no++; }
    
    let passed = yes > no; 
    let cvp = activeCheck.currentVotingPlayer;

    db.ref(`rooms/${roomCode}/activeCheck/claims/${cvp}/status`).set(passed ? "accepted" : "rejected");

    let claimKeys = Object.keys(activeCheck.claims);
    let currentIndex = claimKeys.indexOf(cvp);

    if (currentIndex + 1 < claimKeys.length) {
        db.ref(`rooms/${roomCode}/activeCheck`).update({ currentVotingPlayer: claimKeys[currentIndex + 1], votes: null });
    } else {
        finalizeTurn();
    }
}

function resolveNoClaims() { finalizeTurn(); }

function finalizeTurn() {
    db.ref(`rooms/${roomCode}`).once('value').then(snap => {
        let room = snap.val();
        let ac = room.activeCheck;
        let claims = ac.claims || {};

        let acceptedClaimers = [];
        for(let c in claims) {
            if(claims[c].status === "accepted") acceptedClaimers.push(c);
        }

        let totalPeople = 1 + acceptedClaimers.length;
        let scoreType = 'unique';
        if (totalPeople === 2) scoreType = 'jinxo';
        if (totalPeople >= 3) scoreType = 'match';

        let updates = {};
        updates[`rooms/${roomCode}/players/${ac.proposerName}/scores/${ac.proposerIndex}`] = scoreType;

        acceptedClaimers.forEach(p => {
            let pIndex = claims[p].index;
            updates[`rooms/${roomCode}/players/${p}/scores/${pIndex}`] = scoreType;
        });

        updates[`rooms/${roomCode}/currentTurnIndex`] = (room.currentTurnIndex + 1) % room.turnOrder.length;
        updates[`rooms/${roomCode}/activeCheck`] = null;

        db.ref().update(updates);
    });
}

function updateMyBoardColors(scores) {
    let totalScore = 0;
    let numericScores = [];

    scores.forEach((status, index) => {
        let btn = document.getElementById(`btn-cell-${index}`);
        let icon = document.getElementById(`icon-cell-${index}`);
        let points = 0;

        btn.classList.remove("bg-gray-200", "bg-red-300", "bg-yellow-300", "bg-blue-300");

        if (status === "pending") {
            btn.classList.add("bg-gray-200"); icon.innerText = "⬜"; btn.disabled = false;
        } else {
            btn.disabled = true;
            if (status === "unique") { points = 0; btn.classList.add("bg-red-300"); icon.innerText = "❌"; }
            else if (status === "jinxo") { points = 2; btn.classList.add("bg-yellow-300"); icon.innerText = "⭐"; }
            else if (status === "match") { points = 1; btn.classList.add("bg-blue-300"); icon.innerText = "⭕"; }
        }
        numericScores.push(points); totalScore += points;
    });

    let bingoBonus = 0; let bingoHTML = "";
    const grid = [[numericScores[0], numericScores[1], numericScores[2]], [numericScores[3], numericScores[4], numericScores[5]], [numericScores[6], numericScores[7], numericScores[8]]];
    const sGrid = [[scores[0], scores[1], scores[2]], [scores[3], scores[4], scores[5]], [scores[6], scores[7], scores[8]]];

    for (let i = 0; i < 3; i++) {
        let bVal = i + 1;
        if (sGrid[i].every(s => s === "jinxo" || s === "match")) { bingoBonus += bVal; bingoHTML += `<p class="text-green-400">🎯 Bingo แถวนอนที่ ${i+1} (+${bVal})</p>`; }
        if (sGrid[0][i] !== "pending" && sGrid[0][i] !== "unique" && sGrid[1][i] !== "pending" && sGrid[1][i] !== "unique" && sGrid[2][i] !== "pending" && sGrid[2][i] !== "unique") {
            bingoBonus += bVal; bingoHTML += `<p class="text-green-400">🎯 Bingo แนวตั้งที่ ${i+1} (+${bVal})</p>`;
        }
    }
    document.getElementById("total-score").innerText = totalScore + bingoBonus;
    document.getElementById("bingo-details").innerHTML = bingoHTML;
}