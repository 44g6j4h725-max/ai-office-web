/* AI 비서실 — 로그인·폴링·전송 */
(function () {
  "use strict";

  var CFG = window.OFFICE_CONFIG || {};
  var UI = window.OfficeUI;

  var SESSION_KEY = "ai-office.session";
  var PREF_KEY = "ai-office.room";
  var OFFICE_POLL_MS = 25000; // 비서실 지시: 25초
  var ROOM_POLL_MS = 28000; // 에이전트 채팅방: 28초
  var AGENT_TARGETS = ["pickle", "muse", "gpt"];
  var MEETING_TARGETS = ["pickle", "muse", "gpt"];

  var state = {
    session: null,
    email: "",
    tab: "office",
    officeTarget: "pickle",
    room: { mode: "single", turns: 4, target: "pickle" },
    tidy: false,
    items: [],
    timer: null,
    busy: false,
    ackedSent: {}
  };

  var TIDY_KEEP = 8;

  var dom = {};

  function ApiError(status, message) {
    this.name = "ApiError";
    this.status = status;
    this.message = message;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function $(id) {
    return document.getElementById(id);
  }

  // ---------------------------------------------------------------- config
  function apiBase() {
    var base = String(CFG.API_BASE || "").trim().replace(/\/+$/, "");
    if (!base || /YOUR-SERVICE/i.test(base)) {
      throw new ApiError(0, "config.js 의 API_BASE 를 먼저 채워 주세요.");
    }
    return base;
  }

  function configProblems() {
    var problems = [];
    if (!CFG.API_BASE || /YOUR-SERVICE/i.test(String(CFG.API_BASE))) problems.push("API_BASE");
    if (!CFG.GOOGLE_CLIENT_ID || /^YOUR_/i.test(String(CFG.GOOGLE_CLIENT_ID))) problems.push("GOOGLE_CLIENT_ID");
    return problems;
  }

  // ------------------------------------------------------------------- api
  function api(path, options) {
    options = options || {};
    var auth = options.auth !== false;
    var headers = {};
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (auth && state.session && state.session.token) {
      headers.Authorization = "Bearer " + state.session.token;
    }
    return apiBaseAsync().then(function (base) {
      return fetch(base + path, {
        method: options.method || "GET",
        headers: headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        cache: "no-store",
        credentials: "omit"
      }).then(function (res) {
        return res.text().then(function (text) {
          var data = {};
          try {
            data = text ? JSON.parse(text) : {};
          } catch (err) {
            data = {};
          }
          if (res.status === 401 && auth) {
            handleUnauthorized();
            throw new ApiError(401, "세션이 만료되었어요. 다시 로그인해 주세요.");
          }
          if (!res.ok) {
            throw new ApiError(res.status, (data && data.detail) || "요청을 처리하지 못했어요 (" + res.status + ")");
          }
          return data;
        });
      });
    });
  }

  function apiBaseAsync() {
    return new Promise(function (resolve, reject) {
      try {
        resolve(apiBase());
      } catch (err) {
        reject(err);
      }
    });
  }

  // --------------------------------------------------------------- session
  function loadSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var saved = JSON.parse(raw);
      if (!saved || !saved.token) return null;
      if (saved.expires_at && Date.now() / 1000 > Number(saved.expires_at) - 30) return null;
      return saved;
    } catch (err) {
      return null;
    }
  }

  function saveSession(data) {
    var saved = { token: data.token, expires_at: data.expires_at };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(saved));
    state.session = saved;
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (err) {
      /* 무시 */
    }
    state.session = null;
    state.email = "";
  }

  function loadPrefs() {
    try {
      var raw = sessionStorage.getItem(PREF_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved && (saved.mode === "single" || saved.mode === "meeting")) state.room.mode = saved.mode;
      if (saved && [4, 6, 8].indexOf(Number(saved.turns)) >= 0) state.room.turns = Number(saved.turns);
      if (saved && AGENT_TARGETS.indexOf(saved.target) >= 0) state.room.target = saved.target;
    } catch (err) {
      /* 무시 */
    }
  }

  function savePrefs() {
    try {
      sessionStorage.setItem(PREF_KEY, JSON.stringify(state.room));
    } catch (err) {
      /* 무시 */
    }
  }

  // ------------------------------------------------------------------ views
  function toast(message, kind) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.className = "toast show" + (kind === "error" ? " error" : "");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      dom.toast.className = "toast";
    }, 3200);
  }

  function showLogin(message) {
    stopPolling();
    dom.appView.hidden = true;
    dom.loginView.hidden = false;
    dom.loginError.textContent = message || "";
    renderGoogleButton();
  }

  function handleUnauthorized() {
    clearSession();
    showLogin("로그인이 만료되었어요. 다시 로그인해 주세요.");
  }

  function enterApp(me) {
    state.email = (me && me.email) || state.email || "";
    dom.whoEmail.textContent = state.email;
    dom.loginView.hidden = true;
    dom.appView.hidden = false;
    applyRoomPrefs();
    renderTab();
    syncFeed();
    startPolling();
  }

  function renderTab() {
    var office = state.tab === "office";
    dom.tabOffice.setAttribute("aria-selected", office ? "true" : "false");
    dom.tabRoom.setAttribute("aria-selected", office ? "false" : "true");
    dom.panelOffice.classList.toggle("active", office);
    dom.panelRoom.classList.toggle("active", !office);
  }

  function currentDelay() {
    return state.tab === "room" ? ROOM_POLL_MS : OFFICE_POLL_MS;
  }

  // ------------------------------------------------------------------- auth
  var googleReady = false;
  var googleTries = 0;

  function renderGoogleButton() {
    if (configProblems().length) {
      dom.setupNote.hidden = false;
      dom.loginHint.textContent = "설정을 채우면 Google 로그인 버튼이 나타나요.";
      return;
    }
    dom.setupNote.hidden = true;
    if (window.google && google.accounts && google.accounts.id) {
      if (!googleReady) {
        google.accounts.id.initialize({
          client_id: CFG.GOOGLE_CLIENT_ID,
          callback: onGoogleCredential,
          auto_select: false,
          cancel_on_tap_outside: true,
          ux_mode: "popup"
        });
        googleReady = true;
      }
      dom.gsiButton.textContent = "";
      google.accounts.id.renderButton(dom.gsiButton, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "signin_with",
        shape: "pill",
        logo_alignment: "left",
        locale: "ko",
        width: 280
      });
      dom.loginHint.textContent = "허용된 Google 계정으로만 들어올 수 있어요.";
      return;
    }
    googleTries += 1;
    dom.loginHint.textContent = "Google 로그인을 준비하고 있어요…";
    if (googleTries > 30) {
      dom.loginHint.textContent = "Google 로그인 스크립트를 불러오지 못했어요. 네트워크를 확인한 뒤 새로고침해 주세요.";
      return;
    }
    setTimeout(renderGoogleButton, 400);
  }

  function onGoogleCredential(response) {
    if (!response || !response.credential) {
      dom.loginError.textContent = "Google 로그인 응답이 비어 있어요. 다시 시도해 주세요.";
      return;
    }
    dom.loginError.textContent = "";
    dom.loginHint.textContent = "확인하는 중…";
    api("/api/auth/google", { method: "POST", body: { id_token: response.credential }, auth: false })
      .then(function (data) {
        saveSession(data);
        state.email = data.email || "";
        enterApp({ email: data.email });
      })
      .catch(function (err) {
        if (err.status === 403) {
          dom.loginError.textContent = "허용 목록에 없는 계정이에요. (" + (err.message || "") + ")";
        } else {
          dom.loginError.textContent = err.message || "로그인하지 못했어요.";
        }
        dom.loginHint.textContent = "허용된 Google 계정으로만 들어올 수 있어요.";
      });
  }

  // ------------------------------------------------------------------ sync
  function syncFeed() {
    if (!state.session) return Promise.resolve();
    return api("/api/agent-chat/feed?limit=100")
      .then(function (data) {
        state.items = data.items || [];
        renderActive();
      })
      .catch(function (err) {
        if (err.status !== 401) toast(err.message || "새로 고치지 못했어요.", "error");
      });
  }

  function renderActive() {
    var result;
    if (state.tab === "room") {
      var items = state.items;
      var hidden = 0;
      if (state.tidy && items.length > TIDY_KEEP) {
        hidden = items.length - TIDY_KEEP;
        items = items.slice(-TIDY_KEEP);
      }
      result = UI.renderRoom(dom.roomList, items, { hiddenCount: hidden, tidy: state.tidy });
      dom.roomUndo.disabled = !state.tidy;
      updateRoomStatus();
    } else {
      result = UI.renderOffice(dom.officeList, state.items);
    }
    if (result && result.unacked.length) ackItems(result.unacked);
  }

  function updateRoomStatus() {
    var pending = state.items.filter(function (item) {
      return item.status === "pending";
    }).length;
    if (!pending || state.tab !== "room") {
      dom.roomStatus.hidden = true;
      return;
    }
    dom.roomStatus.hidden = false;
    dom.roomStatusText.textContent =
      "다음 답변을 기다려요" + (pending > 1 ? " (" + pending + "건)" : "");
  }

  function ackItems(ids) {
    var fresh = ids.filter(function (id) {
      return !state.ackedSent[id];
    });
    if (!fresh.length) return;
    fresh.forEach(function (id) {
      state.ackedSent[id] = true;
    });
    api("/api/muse-chat/ack", { method: "POST", body: { ids: fresh } })
      .then(function () {
        state.items.forEach(function (item) {
          if (fresh.indexOf(item.id) >= 0) item.acked = true;
        });
      })
      .catch(function () {
        fresh.forEach(function (id) {
          delete state.ackedSent[id];
        });
      });
  }

  function startPolling() {
    stopPolling();
    scheduleNext(currentDelay());
  }

  function scheduleNext(delay) {
    state.timer = setTimeout(function tick() {
      if (document.hidden) {
        scheduleNext(5000);
        return;
      }
      syncFeed().then(function () {
        scheduleNext(currentDelay());
      });
    }, delay);
  }

  function stopPolling() {
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
  }

  // ------------------------------------------------------------------ send
  function setBusy(busy) {
    state.busy = busy;
    dom.officeSend.disabled = busy;
    dom.roomSend.disabled = busy;
  }

  function sendOffice() {
    var text = dom.officeInput.value.trim();
    if (!text) {
      dom.officeInput.focus();
      return;
    }
    if (state.busy) return;
    setBusy(true);
    api("/api/muse-chat/send", {
      method: "POST",
      body: { message: text, target: state.officeTarget, meeting_turns: 1 }
    })
      .then(function () {
        dom.officeInput.value = "";
        autoGrow(dom.officeInput);
        toast(UI.labelFor(state.officeTarget) + "에게 보냈어요");
        return syncFeed();
      })
      .then(function () {
        setTimeout(syncFeed, 6000);
      })
      .catch(function (err) {
        if (err.status !== 401) toast(err.message || "보내지 못했어요.", "error");
      })
      .then(function () {
        setBusy(false);
      });
  }

  function sendRoom() {
    var text = dom.roomInput.value.trim();
    if (!text) {
      dom.roomInput.focus();
      return;
    }
    if (state.busy) return;
    var meeting = state.room.mode === "meeting";
    var body = { message: text, meeting_turns: meeting ? state.room.turns : 1 };
    if (meeting) {
      body.meeting_targets = MEETING_TARGETS.slice();
    } else {
      body.target = state.room.target;
    }

    setBusy(true);
    api("/api/muse-chat/send", { method: "POST", body: body })
      .then(function () {
        dom.roomInput.value = "";
        autoGrow(dom.roomInput);
        toast(meeting ? state.room.turns + "턴 회의를 시작했어요" : "질문을 보냈어요");
        return syncFeed();
      })
      .then(function () {
        setTimeout(syncFeed, 6000);
      })
      .catch(function (err) {
        if (err.status !== 401) toast(err.message || "보내지 못했어요.", "error");
      })
      .then(function () {
        setBusy(false);
      });
  }

  // ------------------------------------------------------------------- ui
  function autoGrow(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 160) + "px";
  }

  function applyRoomPrefs() {
    var meeting = state.room.mode === "meeting";
    dom.modeSingle.setAttribute("aria-pressed", meeting ? "false" : "true");
    dom.modeMeeting.setAttribute("aria-pressed", meeting ? "true" : "false");
    dom.turnRow.hidden = !meeting;
    dom.roomTargetRow.hidden = meeting;
    Array.prototype.forEach.call(dom.turnRow.querySelectorAll(".pill"), function (button) {
      button.setAttribute(
        "aria-pressed",
        Number(button.dataset.turns) === state.room.turns ? "true" : "false"
      );
    });
    Array.prototype.forEach.call(dom.roomTargetRow.querySelectorAll(".mini-target"), function (button) {
      button.setAttribute(
        "aria-pressed",
        button.dataset.target === state.room.target ? "true" : "false"
      );
    });

    if (meeting) {
      dom.roomGuide.textContent =
        "피클 AI부터 시작해 " +
        state.room.turns +
        "턴 동안 메타 뮤즈, GPT와 번갈아 답해요. 끝나면 회의가 자동으로 닫혀요.";
      dom.roomInput.placeholder = state.room.turns + "턴 회의 주제를 적어 주세요";
      dom.roomSend.textContent = "시작";
      dom.roomSend.setAttribute("aria-label", state.room.turns + "턴 회의 시작");
    } else {
      dom.roomGuide.textContent = "한 번 묻고 한 번 답해요. (" + UI.labelFor(state.room.target) + ")";
      dom.roomInput.placeholder = UI.labelFor(state.room.target) + "에게 한 번 물어보기";
      dom.roomSend.textContent = "보내기";
      dom.roomSend.setAttribute("aria-label", "질문 보내기");
    }
  }

  function selectTab(tab) {
    if (state.tab === tab) return;
    state.tab = tab;
    renderTab();
    updateRoomStatus();
    renderActive();
    syncFeed();
    startPolling();
  }

  function wire() {
    dom.loginView = $("login-view");
    dom.appView = $("app-view");
    dom.gsiButton = $("gsi-button");
    dom.loginHint = $("login-hint");
    dom.loginError = $("login-error");
    dom.setupNote = $("setup-note");
    dom.whoEmail = $("who-email");
    dom.logoutBtn = $("logout-btn");
    dom.tabOffice = $("tab-office");
    dom.tabRoom = $("tab-room");
    dom.panelOffice = $("panel-office");
    dom.panelRoom = $("panel-room");
    dom.officeInput = $("office-input");
    dom.officeSend = $("office-send");
    dom.officeList = $("office-list");
    dom.officeFeed = $("office-feed");
    dom.roomInput = $("room-input");
    dom.roomSend = $("room-send");
    dom.roomList = $("room-list");
    dom.roomFeed = $("room-feed");
    dom.roomStatus = $("room-status");
    dom.roomStatusText = $("room-status-text");
    dom.roomTidy = $("room-tidy");
    dom.roomUndo = $("room-undo");
    dom.modeSingle = $("mode-single");
    dom.modeMeeting = $("mode-meeting");
    dom.turnRow = $("turn-row");
    dom.roomTargetRow = $("room-target-row");
    dom.roomGuide = $("room-guide");
    dom.toast = $("toast");

    dom.logoutBtn.addEventListener("click", function () {
      clearSession();
      showLogin("로그아웃했어요.");
    });

    dom.tabOffice.addEventListener("click", function () {
      selectTab("office");
    });
    dom.tabRoom.addEventListener("click", function () {
      selectTab("room");
    });

    Array.prototype.forEach.call(document.querySelectorAll(".target-pill"), function (button) {
      button.addEventListener("click", function () {
        state.officeTarget = button.dataset.target;
        Array.prototype.forEach.call(document.querySelectorAll(".target-pill"), function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
      });
    });

    dom.officeSend.addEventListener("click", sendOffice);
    dom.officeInput.addEventListener("input", function () {
      autoGrow(dom.officeInput);
    });
    dom.officeInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendOffice();
      }
    });

    dom.modeSingle.addEventListener("click", function () {
      state.room.mode = "single";
      savePrefs();
      applyRoomPrefs();
    });
    dom.modeMeeting.addEventListener("click", function () {
      state.room.mode = "meeting";
      savePrefs();
      applyRoomPrefs();
    });
    Array.prototype.forEach.call(dom.turnRow.querySelectorAll(".pill"), function (button) {
      button.addEventListener("click", function () {
        state.room.turns = Number(button.dataset.turns) || 4;
        savePrefs();
        applyRoomPrefs();
      });
    });
    Array.prototype.forEach.call(dom.roomTargetRow.querySelectorAll(".mini-target"), function (button) {
      button.addEventListener("click", function () {
        state.room.target = button.dataset.target;
        savePrefs();
        applyRoomPrefs();
      });
    });

    dom.roomSend.addEventListener("click", sendRoom);
    dom.roomTidy.addEventListener("click", function () {
      state.tidy = true; // 화면에서만 동작. 서버 상태는 건드리지 않는다.
      renderActive();
    });
    dom.roomUndo.addEventListener("click", function () {
      state.tidy = false;
      renderActive();
    });
    dom.roomInput.addEventListener("input", function () {
      autoGrow(dom.roomInput);
    });
    dom.roomInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendRoom();
      }
    });

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && state.session) syncFeed();
    });
  }

  function init() {
    wire();
    loadPrefs();
    var problems = configProblems();
    dom.setupNote.hidden = problems.length === 0;

    var saved = loadSession();
    if (!saved) {
      showLogin("");
      return;
    }
    state.session = saved;
    api("/api/auth/me")
      .then(function (me) {
        enterApp(me);
      })
      .catch(function (err) {
        if (err.status !== 401) {
          // 네트워크 문제여도 세션이 살아 있으면 화면은 열어 준다
          enterApp(null);
        }
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
