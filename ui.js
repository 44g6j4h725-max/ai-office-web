/* AI 비서실 — 화면 그리기 도우미 (인증/통신과 분리) */
(function (global) {
  "use strict";

  var LABELS = { pickle: "피클 AI", muse: "메타 뮤즈", gpt: "GPT" };
  var AVATARS = { pickle: "🥒", muse: "🎭", gpt: "🤖" };
  var AGENTS = ["pickle", "muse", "gpt"];
  var HEADER_RE = /^\[자동 회의\s*(\d+)\s*\/\s*(\d+)\]\s*주제\s*:\s*/;

  function h(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function labelFor(agent) {
    return LABELS[agent] || "상대";
  }

  function speakerOf(item) {
    if (item.speaker) return item.speaker;
    if (item.source === "web") return "me";
    if (AGENTS.indexOf(item.source) >= 0) return item.source;
    return "muse";
  }

  function targetOf(item) {
    if (AGENTS.indexOf(item.target) >= 0) return item.target;
    if (AGENTS.indexOf(item.speaker) >= 0) return item.speaker;
    if (AGENTS.indexOf(item.source) >= 0) return item.source;
    return "pickle";
  }

  /** "[자동 회의 2/4] 주제: xxx" 머리말을 떼고 주제 원문만 돌려준다. */
  function stripMeetingHeader(message) {
    var text = String(message || "");
    var match = HEADER_RE.exec(text);
    if (!match) return { header: null, turn: null, max: null, topic: text.trim(), rest: "" };
    var after = text.slice(match[0].length);
    var lines = after.split("\n");
    var topic = (lines.shift() || "").trim();
    return {
      header: match[0].trim(),
      turn: Number(match[1]),
      max: Number(match[2]),
      topic: topic,
      rest: lines.join("\n").trim()
    };
  }

  function topicOf(item) {
    var parsed = stripMeetingHeader(item.message);
    if (parsed.header) return parsed.topic;
    if (item.topic) return item.topic;
    var first = String(item.message || "").trim().split("\n")[0];
    return first || "(주제 없음)";
  }

  function fmtTime(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    var hh = String(date.getHours()).padStart(2, "0");
    var mm = String(date.getMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  function meetingChip(item) {
    if (!item.meeting_id) return null;
    var turn = Number(item.turn_index || 1);
    var max = Number(item.max_turns || 1);
    return h("span", "chip", "회의 " + turn + "/" + max);
  }

  function addMeta(parent, item, extraChip) {
    var meta = h("div", "meta-row");
    if (extraChip) meta.appendChild(extraChip);
    var time = fmtTime(item.replied_at || item.created_at);
    if (time) meta.appendChild(h("span", null, time));
    parent.appendChild(meta);
  }

  function meBubble(item, text, chipText) {
    var wrap = h("div", "msg me");
    var body = h("div", "msg-body");
    var bubble = h("div", "bubble", text);
    body.appendChild(bubble);
    var chip = chipText ? h("span", "chip", chipText) : null;
    addMeta(body, item, chip);
    wrap.appendChild(body);
    return wrap;
  }

  function agentBubble(item, text, pending) {
    var agent = targetOf(item);
    var wrap = h("div", "msg " + agent);
    wrap.appendChild(h("div", "avatar " + agent, AVATARS[agent] || "🤖"));

    var body = h("div", "msg-body");
    var name = h("div", "name-row", labelFor(agent));
    body.appendChild(name);

    var bubble;
    if (pending) {
      bubble = h("div", "bubble typing");
      bubble.appendChild(document.createTextNode("답변을 준비하고 있어요"));
      var dots = h("span", "dots");
      dots.appendChild(h("i"));
      dots.appendChild(h("i"));
      dots.appendChild(h("i"));
      bubble.appendChild(dots);
    } else {
      bubble = h("div", "bubble", text);
    }
    body.appendChild(bubble);
    addMeta(body, item, meetingChip(item));
    wrap.appendChild(body);
    return wrap;
  }

  function relayBadge(item) {
    var agent = targetOf(item);
    var turn = Number(item.turn_index || 1);
    var max = Number(item.max_turns || 1);
    var state = item.status === "done" ? labelFor(agent) + " 답변 도착" : labelFor(agent) + "에게 전달 중";
    var badge = h("div", "relay-badge", "🤝 회의 " + turn + "/" + max + " · " + state);
    badge.setAttribute("role", "note");
    return badge;
  }

  function emptyState(icon, title, detail) {
    var box = h("div", "empty");
    box.appendChild(h("span", "big", icon));
    box.appendChild(h("div", null, title));
    if (detail) box.appendChild(h("div", null, detail));
    return box;
  }

  function signature(items) {
    return items
      .map(function (item) {
        return [item.id, item.status, item.reply ? 1 : 0, item.turn_index, item.max_turns].join(":");
      })
      .join("|");
  }

  /** 에이전트 채팅방: 말풍선 + 회의 배지 */
  function renderRoom(container, items, opts) {
    opts = opts || {};
    var hidden = Number(opts.hiddenCount || 0);
    var sig = signature(items) + "|h:" + hidden;
    if (container.dataset.sig === sig) return { unacked: [] };
    var scroller = container.parentElement || container;
    var nearBottom =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120;

    container.textContent = "";
    if (hidden > 0) {
      container.appendChild(
        h("div", "relay-badge", "🧹 이전 대화 " + hidden + "개는 화면에서만 접혀 있어요")
      );
    }
    if (!items.length) {
      container.appendChild(
        emptyState("💬", "아직 대화가 없어요.", "아래에서 1회 질문이나 자동 회의를 시작해 보세요.")
      );
    }

    var unacked = [];
    items.forEach(function (item) {
      var isMeeting = Boolean(item.meeting_id);
      var turn = Number(item.turn_index || 1);

      if (isMeeting && turn > 1) {
        container.appendChild(relayBadge(item));
      } else {
        var text = isMeeting ? topicOf(item) : String(item.message || "");
        container.appendChild(
          meBubble(item, text, isMeeting ? "회의 " + turn + "/" + Number(item.max_turns || 1) : "")
        );
      }

      if (item.reply) {
        container.appendChild(agentBubble(item, item.reply, false));
      } else {
        container.appendChild(agentBubble(item, "", true));
      }

      if (!item.acked) unacked.push(item.id);
    });

    container.dataset.sig = sig;
    if (nearBottom) {
      scroller.scrollTop = scroller.scrollHeight;
    }
    return { unacked: unacked };
  }

  /** 비서실 지시: 카드 목록 (1회 질문만) */
  function renderOffice(container, items) {
    var sig = signature(items);
    if (container.dataset.sig === sig) return { unacked: [] };
    container.textContent = "";

    var single = items
      .filter(function (item) {
        return speakerOf(item) === "me" && !item.meeting_id;
      })
      .slice()
      .reverse();

    if (!single.length) {
      container.appendChild(
        emptyState("🗂", "아직 지시가 없어요.", "위에서 대상을 고르고 한 번만 물어보세요.")
      );
      container.dataset.sig = sig;
      return { unacked: [] };
    }

    var unacked = [];
    single.forEach(function (item) {
      var card = h("article", "card-item");
      var head = h("div", "card-head");
      var mine = h("span", "chip me", "나");
      head.appendChild(mine);
      var agent = targetOf(item);
      head.appendChild(h("span", "chip " + agent, labelFor(agent)));
      head.appendChild(h("span", "time", fmtTime(item.created_at)));
      card.appendChild(head);

      card.appendChild(h("div", "q", String(item.message || "")));

      if (item.reply) {
        var answer = h("div", "a");
        var label = h("div", "a-label");
        label.appendChild(h("span", null, labelFor(agent) + " 답변"));
        label.appendChild(h("span", "chip", fmtTime(item.replied_at)));
        answer.appendChild(label);
        answer.appendChild(h("div", null, item.reply));
        card.appendChild(answer);
      } else {
        var wait = h("div", "waiting");
        var pulse = h("span", "pulse");
        pulse.style.cssText = "width:6px;height:6px;border-radius:50%;background:#35c6a0;display:inline-block";
        wait.appendChild(pulse);
        wait.appendChild(h("span", null, "답변을 기다리는 중이에요"));
        card.appendChild(wait);
      }

      container.appendChild(card);
      if (!item.acked) unacked.push(item.id);
    });

    container.dataset.sig = sig;
    return { unacked: unacked };
  }

  global.OfficeUI = {
    LABELS: LABELS,
    AVATARS: AVATARS,
    AGENTS: AGENTS,
    h: h,
    labelFor: labelFor,
    speakerOf: speakerOf,
    targetOf: targetOf,
    stripMeetingHeader: stripMeetingHeader,
    topicOf: topicOf,
    fmtTime: fmtTime,
    renderRoom: renderRoom,
    renderOffice: renderOffice,
    emptyState: emptyState
  };
})(window);
