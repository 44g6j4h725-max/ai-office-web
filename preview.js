/* 레이아웃 확인용 샘플 데이터 (실제 API 를 부르지 않는다) */
(function () {
  "use strict";

  var UI = window.OfficeUI;
  var now = Date.now();
  function at(minutesAgo) {
    return new Date(now - minutesAgo * 60000).toISOString();
  }

  var meetingId = "mtg_preview0001";
  var items = [
    {
      id: "itm_p1",
      message: "다음 주 신제품 출시 채널 전략을 정리해 줘",
      source: "web",
      speaker: "me",
      target: "muse",
      status: "done",
      reply:
        "정리했습니다. ① 커뮤니티 체험단 20명 ② 검색 광고 소재 3종 ③ 유튜브 숏폼 2편을 1주차에 동시에 열고, 2주차에 반응 좋은 채널에 예산을 몰아주는 안을 추천합니다.",
      created_at: at(64),
      replied_at: at(61),
      acked: true,
      meeting_id: meetingId,
      topic: "다음 주 신제품 출시 채널 전략을 정리해 줘",
      turn_index: 1,
      max_turns: 4,
      turns_left: 3
    },
    {
      id: "itm_p2",
      message:
        "[자동 회의 2/4] 주제: 다음 주 신제품 출시 채널 전략을 정리해 줘\n\n메타 뮤즈 직전 답변:\n> 정리했습니다. ① 커뮤니티 체험단 20명 ② 검색 광고 소재 3종 ③ 유튜브 숏폼 2편을 1주차에 동시에 열고, 2주차에 반응 좋은 채널에 예산을 몰아주는 안을 추천합니다.",
      source: "pickle",
      speaker: "pickle",
      target: "pickle",
      status: "done",
      reply:
        "동의합니다. 다만 체험단 20명은 리뷰 품질 관리가 어려우니 12명으로 줄이고, 남은 예산은 검색 광고 A/B 테스트에 쓰는 편이 좋겠습니다. 숏폼은 1편만 먼저 올려 반응을 보고 2편을 결정하죠.",
      created_at: at(58),
      replied_at: at(55),
      acked: true,
      meeting_id: meetingId,
      topic: "다음 주 신제품 출시 채널 전략을 정리해 줘",
      turn_index: 2,
      max_turns: 4,
      turns_left: 2
    },
    {
      id: "itm_p3",
      message:
        "[자동 회의 3/4] 주제: 다음 주 신제품 출시 채널 전략을 정리해 줘\n\n피클 AI 직전 답변:\n> 동의합니다. 다만 체험단 20명은 리뷰 품질 관리가 어려우니 12명으로 줄이고…",
      source: "agent-room",
      speaker: "muse",
      target: "muse",
      status: "done",
      reply:
        "좋습니다. 최종 안은 체험단 12명 · 검색 광고 소재 3종 · 숏폼 1편으로 정리하고, 3주차에 성과를 보고 다음 분기 예산을 다시 잡겠습니다.",
      created_at: at(52),
      replied_at: at(50),
      acked: false,
      meeting_id: meetingId,
      topic: "다음 주 신제품 출시 채널 전략을 정리해 줘",
      turn_index: 3,
      max_turns: 4,
      turns_left: 1
    },
    {
      id: "itm_p4",
      message:
        "[자동 회의 4/4] 주제: 다음 주 신제품 출시 채널 전략을 정리해 줘\n\n메타 뮤즈 직전 답변:\n> 좋습니다. 최종 안은 체험단 12명 · 검색 광고 소재 3종 · 숏폼 1편으로 정리하고…",
      source: "pickle",
      speaker: "pickle",
      target: "pickle",
      status: "pending",
      reply: null,
      created_at: at(49),
      replied_at: null,
      acked: false,
      meeting_id: meetingId,
      topic: "다음 주 신제품 출시 채널 전략을 정리해 줘",
      turn_index: 4,
      max_turns: 4,
      turns_left: 0
    },
    {
      id: "itm_p5",
      message: "이번 주 금요일 오전 일정 비워 줄 수 있어?",
      source: "web",
      speaker: "me",
      target: "pickle",
      status: "done",
      reply: "금요일 오전은 10시 미팅 하나만 남기고 비워 두었습니다. 이동 시간 40분 포함해서 9시 20분에 출발하면 됩니다.",
      created_at: at(210),
      replied_at: at(205),
      acked: true,
      meeting_id: null,
      topic: null,
      turn_index: 1,
      max_turns: 1,
      turns_left: 0
    },
    {
      id: "itm_p6",
      message: "지난달 정산 자료 찾아 줘",
      source: "web",
      speaker: "me",
      target: "muse",
      status: "pending",
      reply: null,
      created_at: at(3),
      replied_at: null,
      acked: false,
      meeting_id: null,
      topic: null,
      turn_index: 1,
      max_turns: 1,
      turns_left: 0
    },
    {
      id: "itm_p7",
      message: "회의 안건을 한 줄로 요약해 줘",
      source: "web",
      speaker: "me",
      target: "gpt",
      status: "done",
      reply: "다음 주 출시 채널과 예산 배분을 확정하는 회의입니다.",
      created_at: at(2),
      replied_at: at(2),
      acked: true,
      meeting_id: null,
      topic: null,
      turn_index: 1,
      max_turns: 1,
      turns_left: 0
    }
  ];

  function $(id) {
    return document.getElementById(id);
  }

  UI.renderRoom($("p-room-list"), items);
  UI.renderOffice($("p-office-list"), items);
  $("p-room-feed").scrollTop = $("p-room-feed").scrollHeight;

  function show(which) {
    var office = which === "office";
    $("p-tab-office").setAttribute("aria-selected", office ? "true" : "false");
    $("p-tab-room").setAttribute("aria-selected", office ? "false" : "true");
    $("p-panel-office").classList.toggle("active", office);
    $("p-panel-room").classList.toggle("active", !office);
    if (!office) $("p-room-feed").scrollTop = $("p-room-feed").scrollHeight;
  }

  $("p-tab-office").addEventListener("click", function () {
    show("office");
  });
  $("p-tab-room").addEventListener("click", function () {
    show("room");
  });
  $("p-show-office").addEventListener("click", function () {
    show("office");
  });
  $("p-show-room").addEventListener("click", function () {
    show("room");
  });

  var params = new URLSearchParams(location.search);
  show(params.get("tab") === "office" ? "office" : "room");

  if (params.get("clean") === "1") {
    var overlays = document.querySelectorAll(".preview-flag, .preview-switch");
    for (var i = 0; i < overlays.length; i++) overlays[i].parentNode.removeChild(overlays[i]);
  }

  if (params.get("mode") === "single") {
    $("p-mode-single").setAttribute("aria-pressed", "true");
    $("p-mode-meeting").setAttribute("aria-pressed", "false");
    $("p-turn-row").hidden = true;
    $("p-room-target-row").hidden = false;
    $("p-room-guide").textContent = "한 번 묻고 한 번 답해요. (피클 AI)";
    $("p-room-input").placeholder = "피클 AI에게 한 번 물어보기";
    $("p-room-send").textContent = "보내기";
    $("p-room-feed").scrollTop = 0;
  }
})();
