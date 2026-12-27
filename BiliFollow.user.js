// ==UserScript==
// @name         B站关注管理器
// @namespace    local.bilifollow.manager
// @version      1.7.2
// @author       Songbreezegit
// @license      GPL-3.0-only
// @homepageURL  https://github.com/Songbreezegit/BiliFollow
// @description  在 B 站关注页分页浏览、搜索、分组、备注、导出，按关注时长和最后投稿时间批量清理关注。
// @match        https://space.bilibili.com/*
// @run-at       document-idle
// @noframes
// @sandbox      DOM
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      api.bilibili.com
// @updateURL    none
// @downloadURL  none
// ==/UserScript==

(() => {
  'use strict';
  if (window !== window.top || location.origin !== 'https://space.bilibili.com') return;
  const id = 'bili-follow-userscript';
  if (document.getElementById(id)) return;
  const pathOwner = () => /^\/([1-9]\d*)\/relation\/follow\/?$/.exec(location.pathname)?.[1];
  const images = {"assets/avatars/1.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiM2NWM0ZmYiLz4KICA8cGF0aCBmaWxsPSIjMzA5YmVjIiBkPSJNMCA2OVEyNyA3OSA2MCA1NVQ5NiAyOVY5NkgwWiIvPgogIDxwYXRoIGQ9Ik0xNCA0NlY0M2EzNCAzNCAwIDAgMSA2OCAwdjUiIHN0cm9rZT0iIzIwNGM3NiIgc3Ryb2tlLXdpZHRoPSI3IiBmaWxsPSJub25lIi8+CiAgPHBhdGggZD0iTTE3IDMzYTMyIDMyIDAgMCAxIDQ5LTE3IiBmaWxsPSJub25lIiBzdHJva2U9IiNkNmYzZmYiIHN0cm9rZS13aWR0aD0iMi41IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8ZyBzdHJva2U9IiMyMDRjNzYiIHN0cm9rZS13aWR0aD0iMy41IiBzdHJva2UtbGluZWpvaW49InJvdW5kIj4KICAgIDxwYXRoIGZpbGw9IiNlZWY3ZmYiIGQ9Ik0yMCA5NlEyMiA3MCA0OCA2NVQ3NiA5NiIvPgogICAgPHBhdGggZmlsbD0iI2ZmZiIgZD0iTTE3IDQ3IDIwIDIxUTIxIDE2IDI2IDE5TDM5IDMwUTQ4IDI4IDU3IDMwTDcxIDE5UTc1IDE3IDc2IDIzTDc5IDQ4UTg2IDc3IDQ4IDc4VDE3IDQ3WiIvPgogICAgPHJlY3QgeD0iOCIgeT0iNDMiIHdpZHRoPSIxMyIgaGVpZ2h0PSIyNCIgcng9IjYiIGZpbGw9IiNmZmNmNGQiLz4KICAgIDxyZWN0IHg9Ijc1IiB5PSI0MyIgd2lkdGg9IjEzIiBoZWlnaHQ9IjI0IiByeD0iNiIgZmlsbD0iI2ZmY2Y0ZCIvPgogIDwvZz4KICA8cGF0aCBmaWxsPSIjZmY5ZWE4IiBkPSJNMjQgMzggMjUgMjUgMzQgMzNaTTcyIDM4IDcxIDI1IDYyIDMzWiIvPgogIDxwYXRoIGQ9Ik0zMSA2MWg0bTI2IDBoNCIgc3Ryb2tlPSIjZmY5ZWE4IiBzdHJva2Utd2lkdGg9IjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxwYXRoIGQ9Ik0zMCA1MnE0LTYgOCAwbTIwIDBxNC02IDggME00MSA1OHEzIDYgNyAwIDQgNiA3IDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzIwNGM3NiIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxwYXRoIGZpbGw9IiNmZmYiIGQ9Im04NiAxNiAyIDUgNSAyLTUgMi0yIDUtMi01LTUtMiA1LTJaIi8+Cjwvc3ZnPgo=","assets/avatars/10.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiNiOWU2OWMiLz4KICA8cGF0aCBkPSJNMCA2MVExNiA0OSA0MCA1N1Q5NiAzNlY5NkgwWiIgZmlsbD0iIzc5YzY4OSIvPgogIDxnIHRyYW5zZm9ybT0icm90YXRlKC05IDQ4IDQ4KSI+CiAgICA8ZyBmaWxsPSIjMjMyOTM5Ij4KICAgICAgPGNpcmNsZSBjeD0iMjEiIGN5PSIyNiIgcj0iMTQiLz48Y2lyY2xlIGN4PSI3NSIgY3k9IjI2IiByPSIxNCIvPgogICAgICA8ZWxsaXBzZSBjeD0iNDgiIGN5PSI5MCIgcng9IjMxIiByeT0iMjUiLz4KICAgIDwvZz4KICAgIDxlbGxpcHNlIGN4PSI0OCIgY3k9IjkzIiByeD0iMTgiIHJ5PSIxNyIgZmlsbD0iI2ZmZiIvPgogICAgPHBhdGggZD0iTTExIDU0UTEzIDIwIDQ4IDIwVDg1IDU0UTg1IDc5IDQ4IDc5VDExIDU0WiIgZmlsbD0iI2ZmZiIgc3Ryb2tlPSIjMjMyOTM5IiBzdHJva2Utd2lkdGg9IjMuNSIvPgogICAgPGcgZmlsbD0iIzIzMjkzOSI+CiAgICAgIDxlbGxpcHNlIGN4PSIzMSIgY3k9IjQ5IiByeD0iMTAiIHJ5PSIxNCIgdHJhbnNmb3JtPSJyb3RhdGUoMzYgMzEgNDkpIi8+CiAgICAgIDxlbGxpcHNlIGN4PSI2NSIgY3k9IjQ5IiByeD0iMTAiIHJ5PSIxNCIgdHJhbnNmb3JtPSJyb3RhdGUoLTM2IDY1IDQ5KSIvPgogICAgICA8cGF0aCBkPSJNNDIgNTZRNDggNTIgNTQgNTZUNDggNjJUNDIgNTZaIi8+CiAgICA8L2c+CiAgICA8cGF0aCBkPSJNNDggNjB2M20tNiAwcTMgNSA2IDAgMyA1IDYgMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMjMyOTM5IiBzdHJva2Utd2lkdGg9IjIuOCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+CiAgICA8Y2lyY2xlIGN4PSIzNCIgY3k9IjQ2IiByPSIzLjUiIGZpbGw9IndoaXRlIi8+PGNpcmNsZSBjeD0iNjIiIGN5PSI0NiIgcj0iMy41IiBmaWxsPSJ3aGl0ZSIvPgogICAgPHBhdGggZD0iTTIzIDYzaDZtMzggMGg2IiBzdHJva2U9IiNmZmI2YWMiIHN0cm9rZS13aWR0aD0iNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+CiAgPC9nPgogIDxwYXRoIGQ9Ik00OCAxOFEzMyAxNyAzMyA2IDQ0IDYgNDggMThRNTAgNSA2MyA0IDYxIDE2IDQ4IDE4WiIgZmlsbD0iIzNmOWQ1NCIvPgo8L3N2Zz4K","assets/avatars/11.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiNlMmVlOGUiLz4KICA8cGF0aCBkPSJNMCA1N1EyMCA1MSA0NCA2MlQ5NiAzOVY5NkgwWiIgZmlsbD0iI2IyZGY3ZSIvPgogIDxnIHN0cm9rZT0iIzI0NTc0MyIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPgogICAgPHBhdGggZD0iTTIxIDc2UTYgNzcgOSA2MUwyMCA1OFEyIDQ3IDE0IDM5TDIzIDM4UTExIDIzIDI1IDIyTDM1IDI2UTMyIDcgNDYgMTFMNTggMjNaIiBmaWxsPSIjZmY5MTQ4Ii8+CiAgICA8cGF0aCBkPSJNMTMgOTZRMTIgODMgMjAgNjYgMTMgMjQgNDIgMTkgNjcgMTUgNjkgMzkgODUgMzkgODYgNTQgODcgNzMgNTkgNzRMNjYgOTYiIGZpbGw9IiM1M2NiODQiLz4KICAgIDxwYXRoIGQ9Ik01MSA5NlEzOSA3MSA1OSA3NCIgZmlsbD0iI2ZmZjJhZCIvPgogICAgPHBhdGggZD0iTTQwIDgycTE4LTE2IDIzLTR0LTE0IDkiIGZpbGw9IiM1M2NiODQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDwvZz4KICA8ZWxsaXBzZSBjeD0iNDUiIGN5PSI0MCIgcng9IjkiIHJ5PSIxMSIgZmlsbD0iI2ZmZiIvPgogIDxlbGxpcHNlIGN4PSI0OCIgY3k9IjQxIiByeD0iNSIgcnk9IjciIGZpbGw9IiMxOTNlMzIiLz4KICA8Y2lyY2xlIGN4PSI0OSIgY3k9IjM4IiByPSIxLjciIGZpbGw9IiNmZmYiLz4KICA8cGF0aCBkPSJNNDQgNThRNjIgNjggODUgNTUiIHN0cm9rZT0iIzI0NTc0MyIgc3Ryb2tlLXdpZHRoPSIzLjUiIGZpbGw9Im5vbmUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxwYXRoIGQ9Ik01MyA2MCA1NiA2NyA2MCA2Mk03MiA2MiA3NiA2NyA3OCA2MCIgZmlsbD0iI2ZmZiIvPgogIDxwYXRoIGQ9Ik0zMiA1NGg3IiBzdHJva2U9IiNmZjk5NzgiIHN0cm9rZS13aWR0aD0iNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+CiAgPHBhdGggZD0iTTY5IDQ4djFtOC0xdjEiIHN0cm9rZT0iIzI0NTc0MyIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8L3N2Zz4K","assets/avatars/12.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiNiYTkzZjQiLz4KICA8cGF0aCBmaWxsPSIjOTg2NGUwIiBkPSJNMCA4NSA5NiAyN1Y5NkgwWiIvPgogIDxjaXJjbGUgY3g9IjQ0IiBjeT0iNTMiIHI9IjM4IiBmaWxsPSIjNzY0M2I1Ii8+CiAgPGNpcmNsZSBjeD0iNDQiIGN5PSI0OSIgcj0iMzciIGZpbGw9IiMyNzIwNDgiIHN0cm9rZT0iIzE3MGYzNiIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgPHBhdGggZD0iTTQ0IDQ5IDE2IDMwUTIyIDIwIDM1IDE2Wk00NCA0OSA3MyA2OFE2NyA3OCA1MyA4MloiIGZpbGw9IiM2NTU1OTciLz4KICA8ZyBmaWxsPSJub25lIiBzdHJva2U9IiM5NjgxY2YiIHN0cm9rZS13aWR0aD0iMS40IiBvcGFjaXR5PSIuNTUiPgogICAgPGNpcmNsZSBjeD0iNDQiIGN5PSI0OSIgcj0iMzEiLz48Y2lyY2xlIGN4PSI0NCIgY3k9IjQ5IiByPSIyNSIvPjxjaXJjbGUgY3g9IjQ0IiBjeT0iNDkiIHI9IjE5Ii8+CiAgPC9nPgogIDxjaXJjbGUgY3g9IjQ0IiBjeT0iNDkiIHI9IjE0IiBmaWxsPSIjZmY3YmE2Ii8+CiAgPHBhdGggZD0iTTMwIDQ5YTE0IDE0IDAgMCAxIDI4IDBaIiBmaWxsPSIjZmZjYjg2Ii8+CiAgPGNpcmNsZSBjeD0iNDQiIGN5PSI0OSIgcj0iNCIgZmlsbD0iIzI3MjA0OCIvPgogIDxwYXRoIGQ9Ik03NiAxNVY0MEw2NCA2MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMzcyNTYwIiBzdHJva2Utd2lkdGg9IjgiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxwYXRoIGQ9Ik03NiAxNVY0MEw2NCA2MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZjBkY2ZmIiBzdHJva2Utd2lkdGg9IjQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KICA8cGF0aCBkPSJtNjkgNTItNiAxMCIgc3Ryb2tlPSIjNTVlNGRjIiBzdHJva2Utd2lkdGg9IjkiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxjaXJjbGUgY3g9Ijc2IiBjeT0iMTgiIHI9IjciIGZpbGw9IiNlNWQ0ZmYiIHN0cm9rZT0iIzQ4MmM3NCIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgPHBhdGggZD0ibTIxIDE0IDIgNiA2IDItNiAyLTIgNi0yLTYtNi0yIDYtMlpNNzcgNjhsMiA0IDQgMi00IDEtMiA1LTEtNS01LTEgNS0yWiIgZmlsbD0iI2ZmZiIvPgo8L3N2Zz4K","assets/avatars/2.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiNmZmMyNTQiLz4KICA8Y2lyY2xlIGN4PSI0NyIgY3k9IjU4IiByPSI0MiIgZmlsbD0iI2ZmZTE4MCIvPgogIDxnIHRyYW5zZm9ybT0icm90YXRlKC05IDQ4IDUwKSI+CiAgICA8cGF0aCBkPSJNMTkgOTZRMjIgNzggMzQgNjlINjJRNzcgNzggNzkgOTZaIiBmaWxsPSIjZTk3MTI5Ii8+CiAgICA8cGF0aCBkPSJNMjcgNzMgNjIgNjkgNzMgNzggNDUgOTUgMjggODJaIiBmaWxsPSIjZWQ0ZjQxIi8+CiAgICA8cGF0aCBkPSJNMTQgNDJRMTEgMiAyNCAxM0wzOSAyNVE0OCAyMiA1NyAyNUw3MyAxMlE4NSA3IDgyIDQyQzk3IDYzIDc3IDc4IDQ4IDc4Uy0xIDYzIDE0IDQyWiIgZmlsbD0iI2VmODUzMSIgc3Ryb2tlPSIjOGQ0NDFmIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2Utd2lkdGg9IjMuNSIvPgogICAgPHBhdGggZmlsbD0iI2I1NTIyOSIgZD0iTTIwIDM1UTE4IDE3IDI0IDIwTDMyIDI4Wk03NiAzNVE3OCAxNyA3MiAyMEw2NCAyOFoiLz4KICAgIDxwYXRoIGZpbGw9IiNmZmY2ZGEiIGQ9Ik0xMyA1M1EyOSA1NSAzOCA1MCA0OCA0MyA1OCA1MCA2OCA1NSA4MyA1MyA4NSA3NSA0OCA3NlQxMyA1M1oiLz4KICAgIDxwYXRoIGQ9Im0yOSAzOCA1LTJtMjggMCA1IDIiIHN0cm9rZT0iI2ZmZjZkYSIgc3Ryb2tlLXdpZHRoPSI1IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICAgIDxnIGZpbGw9IiMzYzI2MWYiPgogICAgICA8ZWxsaXBzZSBjeD0iMzEiIGN5PSI0NyIgcng9IjMuNSIgcnk9IjQuNSIvPgogICAgICA8ZWxsaXBzZSBjeD0iNjUiIGN5PSI0NyIgcng9IjMuNSIgcnk9IjQuNSIvPgogICAgICA8cGF0aCBkPSJNNDEgNTJRNDggNDggNTUgNTJRNTUgNTggNDggNTlUNDEgNTJaTTM3IDYwUTQ4IDY2IDU5IDYwUTQ5IDc5IDM3IDYwWiIvPgogICAgPC9nPgogICAgPHBhdGggZD0iTTQzIDY2UTQ4IDYzIDUzIDY2VjcwYTUgNSAwIDEgMS0xMCAwWiIgZmlsbD0iI2ZmODc5MCIvPgogIDwvZz4KPC9zdmc+Cg==","assets/avatars/3.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8ZGVmcz4KICAgIDxsaW5lYXJHcmFkaWVudCBpZD0iZHVzayIgeDI9IjAiIHkyPSIxIj4KICAgICAgPHN0b3Agc3RvcC1jb2xvcj0iIzM0MjY4MiIvPjxzdG9wIG9mZnNldD0iLjUiIHN0b3AtY29sb3I9IiM5NzYwZTIiLz48c3RvcCBvZmZzZXQ9Ii44MiIgc3RvcC1jb2xvcj0iI2ZmOWZiZSIvPgogICAgPC9saW5lYXJHcmFkaWVudD4KICA8L2RlZnM+CiAgPHJlY3Qgd2lkdGg9Ijk2IiBoZWlnaHQ9Ijk2IiBmaWxsPSJ1cmwoI2R1c2spIi8+CiAgPHBhdGggZD0iTTY4IDEzYTE0IDE0IDAgMSAwIDEyIDIxQTE1IDE1IDAgMCAxIDY4IDEzWiIgZmlsbD0iI2ZmZjZjZSIvPgogIDxwYXRoIGQ9Ik00NyA5IDIzIDM4IDI4IDI5WiIgZmlsbD0iI2Q5YzdmZiIvPgogIDxnIGZpbGw9IiNmZmYiPgogICAgPHBhdGggZD0ibTI0IDMxIDIgNSA1IDItNSAxLTIgNi0yLTYtNS0xIDUtMlpNNDUgMjVsMSA0IDQgMS00IDEtMSA0LTEtNC00LTEgNC0xWiIvPgogICAgPGNpcmNsZSBjeD0iMjYiIGN5PSIxOCIgcj0iMS41Ii8+PGNpcmNsZSBjeD0iODQiIGN5PSI0MyIgcj0iMS41Ii8+PGNpcmNsZSBjeD0iNTUiIGN5PSI5IiByPSIxIi8+CiAgICA8Y2lyY2xlIGN4PSIxMyIgY3k9IjQ5IiByPSIxIi8+PGNpcmNsZSBjeD0iNTMiIGN5PSIzOSIgcj0iMS4yIi8+PGNpcmNsZSBjeD0iMzYiIGN5PSI0MyIgcj0iMS4yIi8+CiAgPC9nPgogIDxwYXRoIGQ9Ik0wIDQ4IDIzIDU5IDQzIDQ1IDU5IDU5IDcxIDUxIDk2IDYxVjk2SDAiIGZpbGw9IiNiZTg3ZGYiLz4KICA8cGF0aCBkPSJNMCA3MyAyMSA1MiAzNiA2NSA2MCA0MiA5NiA3NFY5NkgwWiIgZmlsbD0iIzU4NDRiYSIvPgogIDxwYXRoIGQ9Im02MCA0MiAxNyAxNS0xMS00IDIgOS05LTEwLTcgNiAxLTQtOSA0Wk0yMSA1MmwxMCA5LTktMy0yIDQtNS0zWiIgZmlsbD0iI2ZmZjBmYSIvPgogIDxwYXRoIGQ9Ik0wIDY0IDM5IDc0IDU2IDY4IDk2IDYxVjk2SDBaIiBmaWxsPSIjMzgyNjc5Ii8+CiAgPHBhdGggZD0iTTAgNzIgMzEgNzggNTAgODIgNjkgNzAgOTYgNjBWOTZIMFoiIGZpbGw9IiMyMjE5NTkiLz4KPC9zdmc+Cg==","assets/avatars/4.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiM4OGUzY2EiLz4KICA8cGF0aCBmaWxsPSIjNTRjOWFlIiBkPSJNMCA3NSA3MyAzOCA5NiA0OVY5NkgwWiIvPgogIDxnIHRyYW5zZm9ybT0icm90YXRlKC0xMiA0OCA0OCkiPgogICAgPHBhdGggZD0iTTU3IDI1UTg0IDggODkgNDBUNzQgNzkiIHN0cm9rZT0iIzI4NTM2MSIgc3Ryb2tlLXdpZHRoPSI0IiBmaWxsPSJub25lIi8+CiAgICA8cmVjdCB4PSIxOCIgeT0iMjMiIHdpZHRoPSIxMiIgaGVpZ2h0PSIxMCIgcng9IjMiIGZpbGw9IiNmYzc2NWYiIHN0cm9rZT0iIzIzNDY1YSIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgICA8cGF0aCBkPSJNMTkgMjhIMzRMMzkgMjBINTlMNjQgMjhINzdRODQgMjggODQgMzZWNjZRODQgNzUgNzYgNzVIMjBRMTIgNzUgMTIgNjZWMzZRMTIgMjggMTkgMjhaIiBmaWxsPSIjZmZmOGU4IiBzdHJva2U9IiMyMzQ2NWEiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgogICAgPHBhdGggZD0iTTEyIDQwSDg0VjY2SDEyWiIgZmlsbD0iIzIzNDY1YSIvPgogICAgPHBhdGggZD0iTTY2IDM1aDlNNDQgMjZoOSIgc3Ryb2tlPSIjMjM0NjVhIiBzdHJva2Utd2lkdGg9IjQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogICAgPGNpcmNsZSBjeD0iMjMiIGN5PSI0OSIgcj0iMy41IiBmaWxsPSIjZmZiNjViIi8+CiAgICA8Y2lyY2xlIGN4PSI0OSIgY3k9IjUyIiByPSIyMSIgZmlsbD0iI2ZmZWZkNyIgc3Ryb2tlPSIjMjM0NjVhIiBzdHJva2Utd2lkdGg9IjQiLz4KICAgIDxjaXJjbGUgY3g9IjQ5IiBjeT0iNTIiIHI9IjE1IiBmaWxsPSIjMjY0YjY5Ii8+CiAgICA8Y2lyY2xlIGN4PSI0OSIgY3k9IjUyIiByPSIxMCIgZmlsbD0iIzEzMmI0ZSIvPgogICAgPGNpcmNsZSBjeD0iNDMiIGN5PSI0NiIgcj0iNS41IiBmaWxsPSIjYTVlZWVjIi8+CiAgICA8Y2lyY2xlIGN4PSI1NSIgY3k9IjU3IiByPSIzIiBmaWxsPSIjNjVjM2UyIi8+CiAgPC9nPgogIDxwYXRoIGQ9Im0xNiAxMyAyIDcgNyAyLTcgMi0yIDctMi03LTctMiA3LTJaIiBmaWxsPSIjZmZmIi8+Cjwvc3ZnPgo=","assets/avatars/5.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiNmZmFkYzYiLz4KICA8cGF0aCBkPSJNMCA3NXExNS0yMCAyNy00VDU2IDY2VDk2IDY4Vjk2SDBaIiBmaWxsPSIjZjM4M2FiIi8+CiAgPGcgdHJhbnNmb3JtPSJyb3RhdGUoOCA0OCA1MCkiPgogICAgPHBhdGggZmlsbD0iI2ZmZmFmOCIgc3Ryb2tlPSIjODgzZjVjIiBzdHJva2Utd2lkdGg9IjMuNSIgZD0iTTI0IDQwQzEyLTcgNDItNSA0MyAzNFE0OCAzMyA1MyAzNEM1NC01IDg0LTcgNzIgNDAgOTYgNTggNzggODEgNDggODFTMCA1OCAyNCA0MFoiLz4KICAgIDxwYXRoIGQ9Ik0zMSAzM1EyNiA0IDM0IDI0bDIgOG0yNCAwcTYtMjkgNi05bC0xIDEwIiBzdHJva2U9IiNmZjkyYWQiIHN0cm9rZS13aWR0aD0iNSIgZmlsbD0ibm9uZSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+CiAgICA8cGF0aCBkPSJNMzIgNTN2NG0zMi00djRtLTIxIDRxMiA2IDUgMSAzIDUgNS0xIiBzdHJva2U9IiM2NDJiNDkiIHN0cm9rZS13aWR0aD0iNC41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIGZpbGw9Im5vbmUiLz4KICAgIDxwYXRoIGQ9Ik0yNSA2M2g2bTM0IDBoNiIgc3Ryb2tlPSIjZmZhMmI2IiBzdHJva2Utd2lkdGg9IjYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogICAgPHBhdGggZD0iTTQ1IDU5aDZsLTMgNFoiIGZpbGw9IiM2NDJiNDkiLz4KICAgIDxwYXRoIGQ9Ik00MiA4NUMyOCA5MSAyNyA3MCA0MyA3NUw1MyA3OFE2OCA2OSA2NSA4NFQ0OCA4NVoiIGZpbGw9IiNmOTU2ODQiIHN0cm9rZT0iIzg4M2Y1YyIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgICA8Y2lyY2xlIGN4PSI0OCIgY3k9IjgxIiByPSI1IiBmaWxsPSIjZmZjMjU4Ii8+CiAgPC9nPgogIDxwYXRoIGZpbGw9IiNmZmYiIGQ9Im0xMiAzMCAyIDUgNSAyLTUgMi0yIDUtMi01LTUtMiA1LTJaIi8+Cjwvc3ZnPgo=","assets/avatars/6.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiMzZjgwZGMiLz4KICA8cGF0aCBkPSJNMCA2MyA5NiA0NlY5NkgwWiIgZmlsbD0iIzVmYTlmZSIvPgogIDxlbGxpcHNlIGN4PSI0OCIgY3k9Ijc0IiByeD0iMzYiIHJ5PSIxMCIgZmlsbD0iIzI2NWFhNSIvPgogIDxlbGxpcHNlIGN4PSI0NCIgY3k9IjcwIiByeD0iMzUiIHJ5PSIxMCIgZmlsbD0iI2ZmZTdhMSIgc3Ryb2tlPSIjMWQzYzczIiBzdHJva2Utd2lkdGg9IjMiLz4KICA8cGF0aCBkPSJNNjQgNDFxMjEtOSAxOSA3VDYyIDYwIiBmaWxsPSJub25lIiBzdHJva2U9IiMxZDNjNzMiIHN0cm9rZS13aWR0aD0iMTEiLz4KICA8cGF0aCBkPSJNNjQgNDFxMjEtOSAxOSA3VDYyIDYwIiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmY0ZGIiIHN0cm9rZS13aWR0aD0iNSIvPgogIDxwYXRoIGQ9Ik0xNiAzNlExNiA3MyA0MyA3M1Q3MCAzNloiIGZpbGw9IiNmZmY3ZTIiIHN0cm9rZT0iIzFkM2M3MyIgc3Ryb2tlLXdpZHRoPSIzLjUiLz4KICA8ZWxsaXBzZSBjeD0iNDMiIGN5PSIzNiIgcng9IjI3IiByeT0iOSIgZmlsbD0iI2ZmZjdlMiIgc3Ryb2tlPSIjMWQzYzczIiBzdHJva2Utd2lkdGg9IjMuNSIvPgogIDxlbGxpcHNlIGN4PSI0MyIgY3k9IjM3IiByeD0iMjEiIHJ5PSI1IiBmaWxsPSIjOTM0NTJhIi8+CiAgPHBhdGggZD0iTTMxIDM3UTM5IDMyIDQ5IDM3VDU4IDM2IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmQxOTMiIHN0cm9rZS13aWR0aD0iMi41IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8cGF0aCBkPSJNNDMgNTNDMzUgNDQgMzAgNTcgNDMgNjQgNTYgNTcgNTEgNDQgNDMgNTNaIiBmaWxsPSIjZmM2YTU4Ii8+CiAgPHBhdGggZD0iTTM2IDIycTMtMyAwLTd0Mi03bTEwIDE0cTUtMyAxLTd0MS03bTEwIDE1cTQtMiAyLTciIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2U2ZjRmZiIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8L3N2Zz4K","assets/avatars/7.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2IiBzaGFwZS1yZW5kZXJpbmc9ImNyaXNwRWRnZXMiPgogIDxyZWN0IHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgZmlsbD0iI2ZmNjE0OCIvPgogIDxwYXRoIGQ9Ik0wIDY0SDE2VjU2SDI0VjQ4SDQwVjQwSDQ4VjMySDU2VjI0SDY0VjE2SDgwVjhIOTZWOTZIMFoiIGZpbGw9IiNmZjg2NDUiLz4KICA8ZyBmaWxsPSIjZmZlNWFmIj4KICAgIDxwYXRoIGQ9Ik0yMCAxNmg0djRoNHY0aC00djRoLTR2LTRoLTR2LTRoNFpNNzYgNjRoNHY0aDR2NGgtNHY0aC00di00aC00di00aDRaIi8+CiAgICA8cGF0aCBkPSJNNDAgMTJoNHY0aC00Wk04IDUyaDR2NEg4Wk04NCA0MGg0djRoLTRaIi8+CiAgPC9nPgogIDxwYXRoIGZpbGw9IiNmZmU5NzMiIGQ9Ik0xNiA4MFY2OEgyNFY2MEgyOFY1Mkg0NFY2OEgzNlY3MkgyOFY4MFoiLz4KICA8cGF0aCBmaWxsPSIjZmZmIiBkPSJNMjQgNzJWNjRIMzJWNTZINDBWNjRIMzJWNzJaIi8+CiAgPHBhdGggZmlsbD0iIzQwMjU0ZiIgZD0iTTEyIDQ4VjQwSDIwVjMySDQwVjI4SDQ0VjI0SDQ4VjIwSDU2VjE2SDY0VjEySDg0VjMySDgwVjQwSDc2VjQ4SDcyVjUySDY4VjU2SDY0Vjc2SDU2Vjg0SDQ4VjY4SDQwVjY0SDM2VjYwSDMyVjU2SDI4VjQ4WiIvPgogIDxwYXRoIGQ9Ik0yMCA0NFY0MEgyNFYzNkgzNlY0MEgzMlY0NFpNNTIgNjRINTZWNjBINjBWNzJINTZWNzZINTJaIiBmaWxsPSIjZmQ0MjUwIi8+CiAgPHBhdGggZD0iTTMyIDQ4SDM2VjQ0SDQwVjQwSDQ0VjM2SDQ4VjMySDUyVjI4SDU2VjI0SDY0VjIwSDcyVjI0SDc2VjMySDcyVjQwSDY4VjQ0SDY0VjQ4SDYwVjUySDU2VjU2SDUyVjYwSDQ4VjY0SDQ0VjYwSDQwVjU2SDM2VjUySDMyWiIgZmlsbD0iI2ZmZjlkZCIvPgogIDxwYXRoIGQ9Ik02NCAyMEg2OFYxNkg4MFYyOEg3NlYzMkg3MlYyOEg2OFYyNEg2NFoiIGZpbGw9IiNmYjNiNGUiLz4KICA8cGF0aCBkPSJNNDggMzZINTJWMzJINjBWMzZINjRWNDRINjBWNDhINTJWNDRINDhaIiBmaWxsPSIjNDAyNTRmIi8+CiAgPHBhdGggZD0iTTUyIDM2SDYwVjQ0SDUyWiIgZmlsbD0iIzU0ZDVmNCIvPgo8L3N2Zz4K","assets/avatars/8.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiNmZmRjNTkiLz4KICA8ZyBmaWxsPSIjZmZiODM3Ij4KICAgIDxjaXJjbGUgY3g9IjExIiBjeT0iNDQiIHI9IjYiLz48Y2lyY2xlIGN4PSI4MyIgY3k9IjM0IiByPSI5Ii8+CiAgICA8Y2lyY2xlIGN4PSIzMyIgY3k9IjEwIiByPSI1Ii8+PGNpcmNsZSBjeD0iNTgiIGN5PSI4OCIgcj0iMTIiLz4KICA8L2c+CiAgPHBhdGggZD0iTTEyIDUxUTkgMzYgMjMgMzJDMzYgMjggMzUgNiA1NSAxNVM2NSAyOSA3NyAzN0M5NCA0OSA3NiA1NiA3NyA2OFM1OCA4NyA0NCA3OUMzMCA3MSAxMyA4MyAxMiA1MVoiIGZpbGw9IiNmZmZiZWUiIHN0cm9rZT0iIzk5NTUxZSIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KICA8Y2lyY2xlIGN4PSI0NiIgY3k9IjQ5IiByPSIyMCIgZmlsbD0iI2ZmYWIxNyIgc3Ryb2tlPSIjZDM2YzE4IiBzdHJva2Utd2lkdGg9IjMiLz4KICA8cGF0aCBkPSJNMzIgNDRxNC0xMCAxNS0xMCIgc3Ryb2tlPSIjZmZlNjc5IiBzdHJva2Utd2lkdGg9IjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgZmlsbD0ibm9uZSIvPgogIDxwYXRoIGQ9Ik0zNiA0OXYybTIwLTJ2Mk00MyA1NHEzIDUgNiAwIiBzdHJva2U9IiM2OTM0MTYiIHN0cm9rZS13aWR0aD0iMy41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIGZpbGw9Im5vbmUiLz4KICA8cGF0aCBkPSJNMzEgMjhsNC0zTTY5IDQ3bDQgMU0xOCA1NGw0LTFtMzUgMjAgNC0yIiBzdHJva2U9IiM2ZjlkNDUiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+CiAgPHBhdGggZD0iTTM0IDU2aDNtMTggMGgzIiBzdHJva2U9IiNmZjc2NTUiIHN0cm9rZS13aWR0aD0iMy41IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPC9zdmc+Cg==","assets/avatars/9.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij4KICA8cmVjdCB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIGZpbGw9IiM2MGNiZmEiLz4KICA8Y2lyY2xlIGN4PSI2OCIgY3k9IjI0IiByPSIxMyIgZmlsbD0iI2ZmZjViMCIvPgogIDxwYXRoIGQ9Ik0wIDMyUTUgMjUgMTIgMjhDMTUgMTggMjkgMTYgMzIgMjZRNDMgMjQgNDYgMzNaTTY1IDQ2UTcwIDM5IDc2IDQxQzc5IDMwIDkyIDMyIDk2IDM4VjQ2WiIgZmlsbD0iI2ZmZiIgb3BhY2l0eT0iLjg1Ii8+CiAgPHBhdGggZD0iTTAgNjEgMjMgMzYgNDQgNTkgNzAgMzUgOTYgNTlWODJIMFoiIGZpbGw9IiMzZDhkY2QiLz4KICA8cGF0aCBkPSJNMCA4MCA0NSAxOSA5NiA4MloiIGZpbGw9IiNmOGZkZmYiLz4KICA8cGF0aCBkPSJNNDUgMTkgMzUgNTIgNDQgNDUgMzEgNzYgNzkgNzQgNTQgNTEgNjIgNTUgNTEgMzJaIiBmaWxsPSIjOThkOGZlIi8+CiAgPHBhdGggZD0iTTQ1IDE5IDUzIDQzIDUxIDU0IDYzIDY1IDQ2IDU4IDM1IDc0IDk2IDgyWiIgZmlsbD0iIzQ3OGFjNyIvPgogIDxwYXRoIGQ9Ik0wIDY1IDEzIDUyIDI1IDU3IDM0IDQ4IDI1IDY5IDUyIDc3IDY2IDY1IDczIDU4IDk2IDY4Vjk2SDBaIiBmaWxsPSIjMWY2Njk5Ii8+CiAgPHBhdGggZD0iTTAgNjIgMTMgNTcgMzEgNzQgNDkgNzggNjggNzEgODMgNTUgOTYgNTdWOTZIMFoiIGZpbGw9IiMxMzQ2NmQiLz4KICA8cGF0aCBkPSJNMTYgOTYgMzYgNzggNTkgNzggNTIgODMgNjUgODYgNTMgOTAgNzUgOTZaIiBmaWxsPSIjYmRlYWZmIi8+CiAgPHBhdGggZD0iTTY3IDY2aDEwbC01LTEyWm02IDdoMTVsLTgtMTlaTTkgNzFoMTRsLTctMTdaIiBmaWxsPSIjMTIzZDYyIi8+Cjwvc3ZnPgo=","assets/bilibili.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA5MCA0MCIgd2lkdGg9IjkwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjMGNiNmYyIj4KICA8IS0tIEJpbGliaWxpIHdvcmRtYXJrIMK3IGh0dHBzOi8vaXIuYmlsaWJpbGkuY29tL21lZGlhL213dmJhZXB2L2xvZ29lbmJsdWUuc3ZnIC0tPgogIDxwYXRoIGQ9Ik0zMC44NCw0Ljc2bDQuMDktLjVhLjIxLjIxLDAsMCwxLC4yNS4ybDIuNjMsMzFhLjIyLjIyLDAsMCwxLS4yMi4yNGgtM2EuMjUuMjUsMCwwLDEtLjI0LS4yMUwzMC42NSw1QS4yMi4yMiwwLDAsMSwzMC44NCw0Ljc2WiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTI1LjI3LDIxLjE3bDQuNTgtLjU2YS4yMi4yMiwwLDAsMSwuMjUuMmwyLDE2LjI0YS4yMy4yMywwLDAsMS0uMTkuMjVsLTMuMzguNDFhLjE5LjE5LDAsMCwxLS4yMi0uMTZMMjUuMDcsMjEuNDRBLjI0LjI0LDAsMCwxLDI1LjI3LDIxLjE3WiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTM5LjQ5LDIwLjkzSDQ0YS4yMi4yMiwwLDAsMSwuMjIuMjJ2MTYuNGEuMjEuMjEsMCwwLDEtLjIxLjIxSDQwLjc0YS4yMS4yMSwwLDAsMS0uMjItLjJMMzkuMjcsMjEuMTdBLjIyLjIyLDAsMCwxLDM5LjQ5LDIwLjkzWiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTIzLjgxLDEyLjlsMS45NC0uMjRhLjIyLjIyLDAsMCwxLC4yNS4xOWwuNzksNS44NWEuMjIuMjIsMCwwLDEtLjIuMjVsLTEuNTQuMTlBLjIyLjIyLDAsMCwxLDI0LjgsMTlsLTEuMTYtNS44NEEuMTkuMTksMCwwLDEsMjMuODEsMTIuOVoiLz4KICA8cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik0yNi44NSwxMi43NGwuNzIsNS44N2EuMjIuMjIsMCwwLDAsLjI1LjE5bDEuNzktLjIyYS4yMS4yMSwwLDAsMCwuMTktLjI0bC0uNzItNS44OGEuMi4yLDAsMCwwLS4yMy0uMThMMjcsMTIuNUEuMjIuMjIsMCwwLDAsMjYuODUsMTIuNzRaIi8+CiAgPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNMzguNjMsMTIuNzlsLjQ2LDUuOTRhLjIuMiwwLDAsMCwuMi4xOGgxLjU5YS4yMS4yMSwwLDAsMCwuMjEtLjIxTDQxLDEyLjc4YS4yMi4yMiwwLDAsMC0uMjItLjIxaC0xLjlBLjIxLjIxLDAsMCwwLDM4LjYzLDEyLjc5WiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTQxLjc1LDEyLjc5bC4xMyw1LjkxYS4yMS4yMSwwLDAsMCwuMjIuMjFoMS42OWEuMjIuMjIsMCwwLDAsLjIyLS4yMlYxMi43OGEuMi4yLDAsMCwwLS4yLS4yMUg0MkEuMjEuMjEsMCwwLDAsNDEuNzUsMTIuNzlaIi8+CiAgPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNNTAuMzYsMzkuNTlhLjI4LjI4LDAsMCwwLC4yMi4yMywyNi4yNywyNi4yNywwLDAsMCwxNy0zLjY4YzIuNjItMS42Miw2LjIzLTUuNTIsMS04LjVhMjMuODMsMjMuODMsMCwwLDAtMTQuNTYtMywuMjUuMjUsMCwwLDEtLjI3LS4yMkExMzYuODcsMTM2Ljg3LDAsMCwxLDUyLjguM2EuMi4yLDAsMCwwLS4yNy0uMkw0NS43MiwyLjU4YS4yMi4yMiwwLDAsMC0uMTUuMjZBMzUyLjMzLDM1Mi4zMywwLDAsMSw1MC4zNiwzOS41OVptMTMuMzctOGEyNi45MSwyNi45MSwwLDAsMS01LjkyLDQuMTkuMjIuMjIsMCwwLDEtLjMyLS4xNGMtLjExLS41NC0uNTktNC0uODYtNi41NmEuMjIuMjIsMCwwLDEsLjI1LS4yNCwyMi45MiwyMi45MiwwLDAsMSw2Ljc3LDIuMzhDNjMuODQsMzEuMyw2My44MywzMS40Nyw2My43MywzMS41NloiLz4KICA8cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik00LjgsMzkuNTlhLjI2LjI2LDAsMCwwLC4yMi4yM0EyNi4yNCwyNi4yNCwwLDAsMCwyMiwzNi4xNGMyLjYyLTEuNjIsNi4yMy01LjUyLDEtOC41YTIzLjgzLDIzLjgzLDAsMCwwLTE0LjU2LTMsLjI2LjI2LDAsMCwxLS4yOC0uMjJBMTM3LjQxLDEzNy40MSwwLDAsMSw3LjI0LjIxLjIxLjIxLDAsMCwwLDcsMEwuMTUsMi40OUEuMjQuMjQsMCwwLDAsMCwyLjc1LDM1Ny41NiwzNTcuNTYsMCwwLDEsNC44LDM5LjU5Wm0xMy4zNy04YTI2Ljg2LDI2Ljg2LDAsMCwxLTUuOTMsNC4xOS4yMS4yMSwwLDAsMS0uMzEtLjE0Yy0uMTItLjU0LS42LTQtLjg3LTYuNTZhLjIyLjIyLDAsMCwxLC4yNS0uMjQsMjMuMTksMjMuMTksMCwwLDEsNi43OCwyLjM4QzE4LjI4LDMxLjMsMTguMjcsMzEuNDcsMTguMTcsMzEuNTZaIi8+CiAgPHBhdGggZD0iTTc2LjUsNC43Nmw0LjA5LS41YS4yMS4yMSwwLDAsMSwuMjUuMmwyLjY0LDMxYS4yMy4yMywwLDAsMS0uMjMuMjRoLTNhLjI1LjI1LDAsMCwxLS4yNC0uMjFMNzYuMzEsNUEuMjIuMjIsMCwwLDEsNzYuNSw0Ljc2WiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTcwLjkzLDIxLjE3bDQuNTgtLjU2YS4yMy4yMywwLDAsMSwuMjYuMmwyLDE2LjI0YS4yMi4yMiwwLDAsMS0uMTkuMjVsLTMuMzguNDFhLjE5LjE5LDAsMCwxLS4yMi0uMTZMNzAuNzQsMjEuNDRBLjIyLjIyLDAsMCwxLDcwLjkzLDIxLjE3WiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTg1LjE1LDIwLjkzaDQuNWEuMjIuMjIsMCwwLDEsLjIyLjIydjE2LjRhLjIxLjIxLDAsMCwxLS4yMS4yMUg4Ni40YS4yMS4yMSwwLDAsMS0uMjItLjJMODQuOTMsMjEuMTdBLjIyLjIyLDAsMCwxLDg1LjE1LDIwLjkzWiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTY5LjQ3LDEyLjlsMS45NC0uMjRhLjIyLjIyLDAsMCwxLC4yNS4xOWwuNzksNS44NWEuMjIuMjIsMCwwLDEtLjE5LjI1bC0xLjU1LjE5YS4yMS4yMSwwLDAsMS0uMjQtLjE3TDY5LjMsMTMuMTNBLjE5LjE5LDAsMCwxLDY5LjQ3LDEyLjlaIi8+CiAgPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNNzIuNTEsMTIuNzRsLjczLDUuODdhLjIxLjIxLDAsMCwwLC4yNC4xOWwxLjgtLjIyYS4yMS4yMSwwLDAsMCwuMTgtLjI0bC0uNzItNS44OGEuMi4yLDAsMCwwLS4yMy0uMThsLTEuODEuMjJBLjIyLjIyLDAsMCwwLDcyLjUxLDEyLjc0WiIvPgogIDxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTg0LjI5LDEyLjc5bC40Niw1Ljk0YS4yLjIsMCwwLDAsLjIuMThoMS41OWEuMjEuMjEsMCwwLDAsLjIxLS4yMWwtLjEzLTUuOTJhLjIyLjIyLDAsMCwwLS4yMi0uMjFIODQuNUEuMjEuMjEsMCwwLDAsODQuMjksMTIuNzlaIi8+CiAgPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNODcuNDEsMTIuNzlsLjEzLDUuOTFhLjIxLjIxLDAsMCwwLC4yMi4yMWgxLjY5YS4yMi4yMiwwLDAsMCwuMjItLjIyVjEyLjc4YS4yLjIsMCwwLDAtLjItLjIxSDg3LjYyQS4yMS4yMSwwLDAsMCw4Ny40MSwxMi43OVoiLz4KPC9zdmc+Cg==","assets/welcome.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMjAiIGhlaWdodD0iMTMwIiB2aWV3Qm94PSIwIDAgMjIwIDEzMCI+CiAgPGcgc3Ryb2tlPSIjZGRkZGRkIiBzdHJva2Utd2lkdGg9IjIiIGZpbGw9IndoaXRlIiBzdHJva2UtbGluZWNhcD0icm91bmQiPgogICAgPGcgdHJhbnNmb3JtPSJyb3RhdGUoMTEgMTUwIDYwKSI+CiAgICAgIDxyZWN0IHg9IjEwMyIgeT0iMjAiIHdpZHRoPSI5NCIgaGVpZ2h0PSI3MSIgcng9IjEwIi8+CiAgICAgIDxwYXRoIGQ9Ik0xNjYgMzVoMTgiLz4KICAgIDwvZz4KICAgIDxnIHRyYW5zZm9ybT0icm90YXRlKC02IDEyNCA1NSkiPgogICAgICA8cmVjdCB4PSI3NSIgeT0iMTQiIHdpZHRoPSI5OCIgaGVpZ2h0PSI3NCIgcng9IjEwIi8+CiAgICAgIDxjaXJjbGUgY3g9Ijk3IiBjeT0iMzYiIHI9IjEwIiBmaWxsPSIjZGRkZGRkIiBzdHJva2U9Im5vbmUiLz4KICAgICAgPHBhdGggZD0iTTExNyAzM2gzM20tMzMgOGgxOU05MCA1OGg2N005MCA2OWg0MiIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgICA8L2c+CiAgPC9nPgogIDxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDE5IDM4KSByb3RhdGUoLTYgNDEgNDApIHRyYW5zbGF0ZSgxIDEpIHNjYWxlKDIuNDcpIgogICAgIHN0cm9rZT0iIzAwYTFkNiIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiIGZpbGw9Im5vbmUiPgogICAgPHBhdGggZD0iTTcuNiAzbDUgNU0yNC40IDNsLTUgNSIvPgogICAgPHJlY3QgeD0iMiIgeT0iOCIgd2lkdGg9IjI4IiBoZWlnaHQ9IjIwIiByeD0iNCIgZmlsbD0id2hpdGUiLz4KICAgIDxwYXRoIGQ9Ik0xMCAxNnYybTEyLTJ2MiIvPgogIDwvZz4KICA8cGF0aCBkPSJNMTY2IDgzYy05LTEyLTI2LTQtMjEgOSAzIDggMTMgMTUgMjEgMjAgOC01IDE4LTEyIDIxLTIwIDUtMTMtMTItMjEtMjEtOVoiIHRyYW5zZm9ybT0icm90YXRlKDEwIDE2NiA5MSkiIGZpbGw9IiNlNzJkNDgiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgo8L3N2Zz4NCg==","bilibili-tv.ico":"data:image/x-icon;base64,AAABAAEAICAAAAEAIACoEAAAFgAAACgAAAAgAAAAQAAAAAEAIAAAAAAAABAAABMLAAATCwAAAAAAAAAAAAD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A1qEAANahAADWoQAG1qEAb9ahAMvWoQD01qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD01qEAy9ahAG/WoQAG1qEAANahAADWoQAA1qEAG9ahAM/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahANDWoQAb1qEAANahAAfWoQDQ1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahANHWoQAH1qEAbtahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAG7WoQDH1qEA/9ahAP/WoQD/1qEAtdahABjWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahABvWoQC11qEA/9ahAP/WoQD/1qEAx9ahAPnWoQD/1qEA/9ahAP/WoQAZ1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahABjWoQD/1qEA/9ahAP/WoQDz1qEA/9ahAP/WoQD/1qEA/9ahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEAANahAADWoQAA1qEAANahAErWoQDn1qEA5NahAErWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAErWoQDn1qEA5NahAErWoQAA1qEAANahAADWoQAA1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQAA1qEAANahAADWoQAA1qEA5tahAP/WoQD/1qEA59ahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEA5tahAP/WoQD/1qEA59ahAADWoQAA1qEAANahAADWoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAADWoQAA1qEAANahAADWoQD/1qEA/9ahAP/WoQD/1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQD/1qEA/9ahAP/WoQD/1qEAANahAADWoQAA1qEAANahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEAANahAADWoQAA1qEAANahAP/WoQD/1qEA/9ahAP/WoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAP/WoQD/1qEA/9ahAP/WoQAA1qEAANahAADWoQAA1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQAA1qEAANahAADWoQAA1qEA5tahAP/WoQD/1qEA5tahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEA5tahAP/WoQD/1qEA5tahAADWoQAA1qEAANahAADWoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAADWoQAA1qEAANahAADWoQBJ1qEA5tahAObWoQBJ1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQBJ1qEA5tahAObWoQBJ1qEAANahAADWoQAA1qEAANahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQD/1qEA/9ahAP/WoQD/1qEA+dahAP/WoQD/1qEA/9ahABnWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAGdahAP/WoQD/1qEA/9ahAPjWoQDH1qEA/9ahAP/WoQD/1qEAttahABnWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahABnWoQC21qEA/9ahAP/WoQD/1qEAx9ahAG3WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQBt1qEABtahAM/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA0NahAAfWoQAA1qEAG9ahAM/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAM/WoQAb1qEAANahAADWoQAA1qEABtahAG7WoQDH1qEA89ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA/9ahAP/WoQD/1qEA89ahAMfWoQBu1qEABtahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEADtahAMXWoQD/1qEA/9ahAP/WoQD/1qEAxdahAA/WoQAA1qEAANahAADWoQAA1qEADtahAMXWoQD/1qEA/9ahAP/WoQD/1qEAxdahAA/WoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAAbWoQDF1qEA/9ahAP/WoQD/1qEA/9ahAMXWoQAP1qEAANahAADWoQAA1qEAANahAADWoQAA1qEADtahAMXWoQD/1qEA/9ahAP/WoQD/1qEAxdahAAbWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAYtahAP/WoQD/1qEA/9ahAP/WoQDF1qEADtahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEADtahAMXWoQD/1qEA/9ahAP/WoQD/1qEAY9ahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQBf1qEA/9ahAP/WoQD/1qEAxdahAA7WoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEADtahAMXWoQD/1qEA/9ahAP/WoQBf1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAATWoQCg1qEA6tahAKjWoQAO1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEAANahAADWoQAA1qEADtahAKjWoQDr1qEAoNahAATWoQAA1qEAANahAADWoQAA1qEAAP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A///////////AAAADgAAAAQAAAAAAAAAAA///wAf//+AP///wD///8A////AP///wDw/w8A8P8PAPD/DwDw/w8A8P8PAPD/DwD///8A////AH///gA///wAAAAAAAAAAAgAAAAcAAAAP8A8A/+AfgH/gP8B/4H/gf+D/8H/////8="};
  const shellStyles = "\n    :host {\n      all: initial !important;\n      position: fixed !important;\n      display: block !important;\n      right: clamp(20px, 2vw, 40px) !important;\n      bottom: clamp(92px, 12vh, 148px) !important;\n      z-index: 2147483646 !important;\n      font: 14px/1.4 \"Segoe UI\", \"Microsoft YaHei UI\", \"PingFang SC\", \"Microsoft YaHei\", sans-serif !important;\n      color-scheme: light !important;\n    }\n    button {\n      display: flex; align-items: center; justify-content: center; gap: 8px;\n      height: 46px; padding: 0 18px 0 13px; background: #fff;\n      border: 1px solid #dddf; border-radius: 24px;\n      color: #202020; font: inherit; font-weight: 600; white-space: nowrap;\n      box-shadow: 0 3px 7px #18192009, 0 6px 22px #18192014; cursor: pointer;\n      transition: color .16s, border-color .16s, transform .16s, box-shadow .16s;\n    }\n    button img { height: 25px; width: 25px; }\n    button:hover, button:focus-visible {\n      color: #c41b35; border-color: #e72d4860; transform: translateY(-2px);\n      box-shadow: 0 3px 7px #18192008, 0 7px 24px #e72d481a;\n    }\n    button:focus-visible { outline: 2px solid #e72d48; outline-offset: 3px; }\n    button:active { transform: none; }\n    dialog {\n      position: fixed; inset: 0; margin: auto; padding: 0; overflow: hidden;\n      width: min(1240px, 92vw); height: min(880px, 89dvh);\n      max-width: none; max-height: none; border: 0; border-radius: 16px;\n      background: #fff; color: #202020; font: inherit;\n      box-shadow: 0 20px 70px #10111c30, 0 4px 18px #10111c12;\n    }\n    dialog::backdrop { background: #15172259; backdrop-filter: blur(2px); animation: enter .17s ease-out; }\n    .launcher[aria-expanded=true] { visibility: hidden; }\n    iframe { display: block; border: 0; width: 100%; height: 100%; }\n    .pending {\n      position: absolute; inset: 0; display: grid; justify-items: center;\n      align-content: center; padding: 24px; gap: 22px; background: white; color: #606060;\n    }\n    .pending button { height: 36px; padding: 0 18px; border-radius: 6px; box-shadow: none; }\n    [hidden] { display: none !important; }\n    @keyframes enter { from { opacity: 0; } }\n    @media (max-width: 1250px) {\n      .launcher { padding: 0 10px; gap: 0; flex-direction: row-reverse; }\n      .launcher span { overflow: hidden; max-width: 0; transition: max-width .16s; }\n      .launcher:is(:hover, :focus-visible) span { max-width: 100px; }\n      .launcher span::after { content: \"\"; display: inline-block; width: 8px; }\n    }\n    @media (max-width: 1100px) {\n      dialog { width: calc(100vw - 40px); height: calc(100dvh - 48px); }\n    }\n    @media (max-width: 600px), (max-height: 480px) {\n      dialog { width: calc(100vw - 16px); height: calc(100dvh - 24px); border-radius: 12px; }\n      :host { right: 14px !important; bottom: 86px !important; }\n    }\n    @media (prefers-reduced-motion: reduce) {\n      button, .launcher span { transition: none; }\n      dialog::backdrop { animation: none; }\n    }\n  \n    :host([data-offset]) { margin-bottom: 60px !important; }\n    .view { width: 100%; height: 100%; }\n    .launcher { box-sizing: border-box; }\n    .launcher img { flex-shrink: 0; }\n    ";
  const managerStyles = "* { box-sizing: border-box; }\n[hidden] { display: none !important; }\n.page {\n  --accent: #e72d48;\n  --strong: #c41b35;\n  --line: #dddf;\n  --ink: #1d2026;\n  --sub: #555b66;\n  --faint: #707681;\n  --surface: #f5f6f8;\n  --rule: #ebecef;\n  --tint: #fff3f5;\n  --radius: 9px;\n  --sidebar: 232px;\n  --gutter: clamp(26px, 3.2cqw, 64px);\n  font: 14px/1.55 \"Segoe UI\", \"PingFang SC\", \"Microsoft YaHei UI\", \"Microsoft YaHei\", sans-serif;\n  color: var(--ink);\n  background: #fff;\n  font-variant-numeric: tabular-nums;\n  accent-color: var(--accent);\n}\n.page, h1, h2, h3, p { margin: 0; }\n.page { font: inherit; min-width: 305px; }\nbutton, select, input, textarea, a { font: inherit; color: inherit; }\nbutton, select, input, textarea { border: 0; background: none; padding: 0; margin: 0; }\nbutton, a, select, input[type=checkbox], .choice, .ack, .select-page { cursor: pointer; }\na { text-decoration: none; }\nbutton { white-space: nowrap; transition: color .14s, background-color .14s, border-color .14s; }\nbutton:disabled { cursor: default; opacity: .45; }\n:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }\n::selection { color: var(--ink); background: #ffdce2; }\nsmall { color: var(--faint); font-size: 12px; }\nsvg { width: 18px; height: 18px; flex: none; stroke: currentColor; fill: none; stroke-width: 1.65; stroke-linejoin: round; stroke-linecap: round; vertical-align: middle; }\n.btn, .link, .plain, .icon, .actions, .switch, .brand, .filters, .search, .nav-item, .group-head, .row-actions, .profile, .heading-row,\n.person-line, .tags, #toolbar, #selection, #pages, #account, .choice, .ack, .chosen, #pagination, #pagination label, .review-item {\n  display: flex;\n  align-items: center;\n}\n.btn, .icon, .link { justify-content: center; }\n.btn {\n  gap: 7px; height: 38px; padding: 0 17px;\n  border: 1px solid var(--line); border-radius: var(--radius);\n  background: white; font-weight: 500; white-space: nowrap;\n}\n.btn svg { width: 16px; height: 16px; }\n.btn:enabled:hover { border-color: #b2b5bb; background: var(--surface); }\n.btn:enabled:active, .icon:enabled:active { transform: translateY(1px); }\n.primary, .danger { background: var(--accent); color: white; border-color: var(--accent); font-weight: 600; }\n:is(.primary, .danger):not(:disabled):hover { background: var(--strong); border-color: var(--strong); }\n.destructive { color: var(--strong); }\n.destructive:enabled:hover { background: var(--tint); border-color: var(--accent); }\n.icon { width: 32px; height: 32px; color: var(--sub); border-radius: 7px; flex: none; }\n.icon:enabled:hover { background: var(--surface); color: var(--ink); }\n.plain { color: var(--sub); gap: 11px; }\n.plain:hover, .link, a.name:hover { color: var(--strong); }\n.link { gap: 5px; }\n.link:hover { text-decoration: underline; text-underline-offset: 4px; }\n.actions { gap: 10px; }\n.clip, h1 { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }\n.brand { gap: 11px; font-size: 17px; line-height: 1.35; font-weight: 650; flex: none; white-space: nowrap; }\n.brand img, .brand-toggle img { display: block; width: 72px; height: auto; flex: none; }\n.brand-toggle { align-items: center; gap: 4px; height: 36px; color: var(--sub); border-radius: 6px; }\n.brand-toggle:hover { background: var(--surface); }\n.brand-toggle img { width: 60px; }\n.brand-toggle svg { width: 15px; }\n.mobile, .scrim, .select-page, #result-count { display: none; }\n\n/* Connection and account states */\n.welcome { min-height: 100cqh; display: flex; flex-direction: column; align-items: center; }\n.welcome-head { display: flex; width: 100%; padding: 32px var(--gutter) 32px 27px; justify-content: space-between; align-items: center; }\n.welcome-head .brand { min-height: 38px; }\n.intro { display: flex; flex-direction: column; align-items: center; margin: auto; padding: 20px 22px 68px; text-align: center; }\n.hero { width: min(220px, 65cqw); height: auto; display: block; margin-bottom: 24px; }\n.intro h2 { font-size: clamp(22px, 3cqw, 26px); line-height: 1.4; letter-spacing: -.6px; }\n#intro-note { font-size: 14px; color: var(--sub); margin: 12px 0 28px; max-width: 450px; }\n.intro .btn { height: 40px; padding: 0 18px; }\n#demo { margin-top: 23px; font-size: 13px; color: var(--sub); }\n#demo:hover { color: var(--strong); }\n#demo svg { width: 15px; }\n\n/* Navigation */\naside {\n  position: fixed; inset: 0 auto 0 0; width: var(--sidebar); z-index: 6;\n  display: flex; flex-direction: column; padding: 0 16px;\n  background: #fafafc; border-right: 1px solid var(--rule);\n}\naside .brand { padding: 34px 11px; }\nnav { overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; flex: 1; min-height: 0; }\n.nav-item, .side-links .plain { width: 100%; height: 42px; margin-bottom: 3px; gap: 12px; padding: 0 14px; border-radius: var(--radius); color: #444a54; }\n.nav-item > svg, .side-links svg { color: var(--faint); width: 18px; height: 18px; }\n.nav-item:hover, .side-links .plain:hover { background: #f0f1f4; color: var(--ink); }\n.nav-item[aria-current] { font-weight: 600; color: var(--accent); background: #ffecef; }\n.nav-item[aria-current] > * { color: inherit; }\n.nav-item small { margin-left: auto; font-size: 13px; }\n.group-head { padding: 14px 5px 7px 14px; margin: 18px 0 0; border-top: 1px solid var(--rule); font-size: 12px; font-weight: 500; color: var(--faint); justify-content: space-between; }\n.group-head button:hover { color: var(--accent); }\n.side-links { padding: 15px 0; }\n.side-links .plain { height: 36px; font-size: 13px; }\n.side-links svg:last-child:not(:first-child) { width: 13px; margin-left: auto; }\n#account { gap: 11px; border-top: 1px solid var(--rule); padding: 19px 10px 21px; }\n.identity { min-width: 0; }\n.account-name { font-weight: 600; }\n#account .avatar { width: 36px; height: 36px; }\n\n/* Toolbar and filters */\n#workspace { margin-left: var(--sidebar); padding: 32px var(--gutter) 40px; }\n#workspace > :not(#selection) { max-width: 1240px; margin-inline: auto; }\n#workspace.selecting { padding-bottom: 120px; }\n#toolbar { gap: 14px; margin-bottom: 24px; }\n.heading { display: flex; align-items: center; min-width: 0; margin-right: auto; }\n.heading-row { gap: 10px; min-width: 0; align-items: center; }\n#title { font-size: 24px; font-weight: 650; line-height: 1.4; letter-spacing: -.35px; }\n#title-count { font-size: 14px; font-weight: 600; line-height: 24px; padding: 0 9px; border-radius: 8px; background: var(--surface); color: var(--sub); }\n#title-count:empty { display: none; }\n#subtitle { display: block; font-size: 12px; margin-left: 16px; color: var(--faint); white-space: nowrap; }\n#export { border-color: transparent; padding: 0 11px; color: var(--sub); }\n#export:enabled:hover { background: var(--surface); }\n#cleanup { padding-inline: 13px; }\n#cleanup:enabled:hover { color: var(--strong); border-color: var(--accent); }\n#warning { color: var(--strong); border-left: 2px solid var(--accent); padding: 6px 14px; margin-bottom: 18px; }\n#coverage { display: flex; align-items: center; gap: 14px; padding: 4px 0 10px; color: var(--faint); font-size: 13px; }\n#coverage .link { font-weight: 500; }\n.filters { gap: 16px; margin-bottom: 12px; }\n.search { height: 40px; width: min(418px, 55%); gap: 10px; padding: 0 10px 0 13px; border: 1px solid transparent; background: var(--surface); color: var(--faint); border-radius: var(--radius); margin-right: auto; transition: border-color .15s, background-color .15s; }\n.search:hover { border-color: var(--line); }\n.search:focus-within, textarea:focus, input[type=text]:focus { outline: 0; border-color: var(--accent); background: #fff; box-shadow: 0 0 0 3px var(--tint); }\n#query { width: 100%; min-width: 0; outline: 0; color: var(--ink); }\n#query::-webkit-search-cancel-button { display: none; }\n::placeholder { color: var(--faint); }\nkbd { font: 12px/19px \"Segoe UI\", sans-serif; border: 1px solid var(--line); border-radius: 5px; background: white; padding: 0 7px; }\n.search .icon { margin-right: -6px; }\n.search:has(:placeholder-shown) button, .search:has(input:not(:placeholder-shown)) kbd { display: none; }\n.sort, .page-size { display: flex; align-items: center; color: var(--sub); position: relative; }\n.sort select, #size { appearance: none; padding: 0 29px 0 10px; height: 36px; border-radius: 7px; }\n.sort select:hover, #size:hover { background: var(--surface); color: var(--ink); }\n.sort svg, .page-size svg { pointer-events: none; width: 15px; position: absolute; right: 8px; }\n.switch { padding: 3px; gap: 2px; background: var(--surface); border-radius: var(--radius); }\n.switch .icon { color: var(--faint); width: 35px; height: 32px; }\n.switch .icon:hover { color: var(--ink); }\n.switch .icon[aria-pressed=true] { color: var(--accent); background: #fff; box-shadow: 0 1px 4px #171d301c; }\n.switch .icon[aria-pressed=true] svg { stroke-width: 2; }\n\n/* Flat list */\n.columns {\n  display: grid; align-items: center;\n  grid-template-columns: 38px minmax(0, 1fr) 21% 17% 44px;\n  padding: 0 8px;\n}\n.table-head { color: var(--faint); font-size: 13px; font-weight: 500; height: 42px; border-bottom: 1px solid var(--line); }\n.op-label { text-align: center; }\ninput[type=checkbox] {\n  appearance: none; display: inline-grid; place-content: center; width: 16px; height: 16px; flex: none;\n  border: 1px solid #c4c8cf; border-radius: 5px; background: white;\n}\ninput[type=checkbox]:hover { border-color: var(--accent); }\ninput[type=checkbox]:is(:checked,:indeterminate) { background: var(--accent); border-color: var(--accent); }\ninput[type=checkbox]:checked::after { content: \"\"; width: 7px; height: 4px; border: solid white; border-width: 0 0 2px 2px; transform: translateY(-1px) rotate(-45deg); }\ninput[type=checkbox]:indeterminate::after { content: \"\"; width: 8px; height: 2px; background: white; }\n.row { min-height: 78px; border-bottom: 1px solid var(--rule); transition: background-color .14s; }\n.row:hover, .row:has(:popover-open) { background: #f9fafb; }\n.row:has(input:checked) { background: var(--tint); }\n.profile { gap: 14px; min-width: 0; padding-right: 24px; }\n.avatar {\n  width: 44px; height: 44px; display: grid; place-content: center; font-size: 16px;\n  flex: none; border-radius: 50%; overflow: hidden; background: var(--surface); color: var(--sub);\n  position: relative;\n}\n.avatar img { position: absolute; inset: 0; height: 100%; width: 100%; object-fit: cover; background: var(--surface); }\n.who { min-width: 0; }\n.person-line { gap: 7px; }\n.name { font-size: 15px; font-weight: 600; line-height: 1.5; }\n.sign, .remark { margin-top: 3px; font-size: 13px; color: var(--faint); }\n.remark { color: var(--sub); }\n.remark svg { margin-right: 5px; width: 13px; height: 13px; vertical-align: -2px; }\n.special, .mutual, .verified { display: inline-flex; flex: none; }\n.special svg { width: 14px; height: 14px; fill: var(--accent); stroke: var(--accent); }\n.mutual svg { width: 15px; height: 15px; stroke-width: 2; color: var(--accent); }\n.verified { background: var(--sub); color: white; padding: 2px; border-radius: 50%; }\n.verified svg { stroke-width: 3; width: 10px; height: 10px; }\n.tags { min-width: 0; padding-right: 18px; }\n.tags, time { color: var(--sub); font-size: 13px; }\n.tag { line-height: 23px; border-radius: 6px; padding: 0 8px; background: var(--surface); }\n.ungrouped { color: var(--faint); }\n.row-actions { justify-content: center; }\n.row-actions [data-icon=more] { width: 20px; stroke-width: 3.3; }\n.row-actions .icon { color: var(--faint); }\n.row-actions .icon:hover, .row-actions:has(:popover-open) .icon { color: var(--ink); background: #ebeef2; }\n.row-menu {\n  position: fixed; inset: auto; margin: 0; padding: 5px; width: 150px; max-height: 80cqh;\n  border: 1px solid var(--rule); background: #fff; border-radius: 12px;\n  box-shadow: 0 6px 24px #141b3017;\n}\n.row-menu button { width: 100%; height: 38px; padding: 0 10px; font-size: 13px; border-radius: 7px; color: var(--ink); }\n.row-menu svg { width: 16px; height: 16px; }\n.row-menu button:enabled:hover { background: var(--surface); }\n.row-menu [data-action=unfollow] { color: var(--strong); }\n.row-menu [data-action=unfollow]:enabled:hover { background: var(--tint); }\n#pagination { justify-content: space-between; min-height: 64px; padding: 12px 6px; font-size: 13px; color: var(--sub); }\n#pagination label { gap: 14px; }\n#size { height: 32px; border: 1px solid var(--rule); background: white; }\n#pages { gap: 4px; }\n#pages [aria-current] { background: #ffecef; color: var(--strong); font-weight: 600; }\n#results[aria-busy] #total { color: var(--strong); }\n#results[aria-busy] #rows { opacity: .65; }\n#pages small { padding: 0 3px; }\n.embedded #workspace #pagination {\n  position: sticky; bottom: 0; z-index: 2; background: white; border-top: 1px solid var(--rule);\n}\n.embedded #workspace { padding-bottom: 0; }\n.embedded #workspace.selecting { padding-bottom: 0; }\n.embedded #workspace.selecting #rows { padding-bottom: 92px; }\n.embedded #selection { bottom: 80px; }\n.embedded #rows .row { scroll-margin-block: 84px; }\n#empty { display: grid; justify-items: center; gap: 12px; padding: 95px 15px; color: var(--sub); }\n#empty svg { width: 36px; height: 36px; color: #999; }\n#empty h3 { font-size: 16px; font-weight: 500; }\n\n/* Card view */\n.cards .table-head { display: flex; gap: 10px; margin-bottom: 10px; border: 0; }\n.cards .table-head > span:not(#result-count) { display: none; }\n.cards .select-page, .cards #result-count { display: block; }\n#result-count { margin-left: auto; }\n.cards #rows { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 285px), 1fr)); gap: 16px; }\n.cards .row { position: relative; border: 1px solid var(--rule); border-radius: 12px; padding: 18px 16px 10px; grid-template-columns: minmax(0,1fr) auto auto; row-gap: 13px; transition: background-color .14s, border-color .14s; }\n.cards .row:hover { border-color: var(--line); }\n.cards .row:has(input:checked) { border-color: var(--accent); }\n.cards .row input { position: absolute; right: 17px; top: 20px; }\n.cards .profile { grid-column: 1/-1; }\n.cards .tags { font-size: 12px; padding-right: 9px; }\n.cards time { font-size: 12px; color: var(--faint); }\n.cards .row-actions { margin: 0 -6px 0 9px; }\n\n/* Batch actions and dialogs */\n#selection {\n  position: fixed; bottom: 24px; left: calc(50% + var(--sidebar) / 2); transform: translateX(-50%);\n  gap: 12px; background: white; border-radius: 14px; border: 1px solid var(--rule); padding: 11px 12px 11px 20px;\n  box-shadow: 0 6px 30px #141b301a; z-index: 3; white-space: nowrap;\n}\n.chosen { gap: 16px; margin-right: 5px; }\n.chosen strong { color: var(--strong); }\n#selection .btn { padding: 0 14px; height: 36px; }\n#toast { position: fixed; bottom: 104px; left: 50%; transform: translateX(-50%); background: #222; color: white; z-index: 7; padding: 11px 20px; border-radius: 6px; }\n.page:has(dialog[open]) { overflow: hidden; }\ndialog {\n  border: none; border-radius: 16px; padding: 0; width: min(440px, 92cqw); color: var(--ink);\n  box-shadow: 0 14px 52px #141b3024; max-height: 90cqh;\n}\ndialog[open] { display: flex; flex-direction: column; }\ndialog::backdrop, .scrim { background: #191e2c4d; }\ndialog header, dialog footer { display: flex; align-items: center; gap: 10px; }\ndialog header { justify-content: space-between; padding: 21px 19px 15px 26px; }\ndialog h2 { font-size: 19px; font-weight: 650; }\ndialog footer { justify-content: flex-end; padding: 22px 26px 24px; }\n.dialog-body { overflow: auto; padding: 3px 26px; overflow-wrap: anywhere; }\n.dialog-error:not(:empty) { margin-top: 12px; font-size: 13px; color: var(--strong); }\n.stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: 15px; }\n.hint { color: var(--sub); line-height: 1.75; font-size: 13px; }\n.help h3 { font-size: 14px; margin-bottom: 5px; }\n.help p + h3, .help button { margin-top: 17px; }\ninput[type=text], textarea { border: 1px solid var(--line); border-radius: var(--radius); padding: 11px 13px; width: 100%; resize: vertical; }\n.choices, .review { border-block: 1px solid var(--line); max-height: 35cqh; overflow: auto; }\n.choice, .review-item { padding: 11px 5px; gap: 11px; min-height: 44px; }\n.choice small, .review-item small { margin-left: auto; white-space: nowrap; }\n.review-date { display: block; }\n.relationship { color: var(--strong); font-size: 12px; white-space: nowrap; }\n.choice:hover { background: var(--surface); }\n.choice + .choice, .review-item + .review-item { border-top: 1px solid var(--rule); }\n.export-option { width: 100%; border: 1px solid var(--line); border-radius: var(--radius); padding: 15px; }\n.export-option:hover { background: var(--surface); }\n.export-option svg { color: var(--accent); }\n.export-option svg:last-child { margin-left: auto; color: var(--faint); }\n.ack { gap: 10px; }\nprogress { width: 100%; accent-color: var(--accent); }\n\n/* Keep the current range and the action visible while the short list scrolls. */\ndialog:has(.cleanup) { width: min(610px, 94cqw); }\ndialog:has(.cleanup) footer { padding-top: 16px; }\n.cleanup-fields { display: grid; grid-template-columns: minmax(0, 1.36fr) minmax(0, 1fr) minmax(0, 1.1fr); gap: 16px; }\n.cleanup-fields label, .cleanup-skip, .cleanup-skip label, .cleanup-head, .cleanup-head label, .cleanup-pager {\n  display: flex; align-items: center; gap: 8px;\n}\n.cleanup-fields label { min-width: 0; flex-direction: column; align-items: start; gap: 6px; color: var(--sub); white-space: nowrap; font-size: 13px; position: relative; }\n.cleanup-fields label::after { content: \"\"; position: absolute; right: 14px; bottom: 17px; width: 6px; height: 6px; border: solid var(--sub); border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); pointer-events: none; }\n.cleanup-fields select { appearance: none; width: 100%; min-width: 0; height: 38px; padding: 0 30px 0 11px; border-radius: var(--radius); border: 1px solid var(--line); color: var(--ink); font-size: 14px; text-overflow: ellipsis; }\n.cleanup-fields select:hover { border-color: #b2b5bb; }\n.cleanup-skip { flex-wrap: wrap; padding: 18px 0; gap: 10px 21px; font-size: 13px; }\n.cleanup-skip > span { color: var(--sub); }\n.cleanup-skip label, .cleanup-head label, .cleanup-row { cursor: pointer; }\n.cleanup-scan { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 7px 12px; align-items: center; margin: -3px 0 13px; font-size: 13px; color: var(--sub); }\n.cleanup-scan progress { grid-column: 1 / -1; height: 4px; appearance: none; }\n.cleanup-scan progress::-webkit-progress-bar { border-radius: 4px; background: var(--rule); }\n.cleanup-scan progress::-webkit-progress-value { border-radius: 4px; background: var(--accent); }\n.cleanup-date-label { color: var(--sub); margin-left: auto; padding-right: 9px; }\n.cleanup-row:has(input:disabled), .cleanup-head label:has(input:disabled), .cleanup input:disabled { cursor: default; }\n.cleanup input:disabled { opacity: .5; }\n.cleanup-head { min-height: 43px; justify-content: space-between; border-block: 1px solid var(--line); font-size: 13px; }\n.cleanup-head label { gap: 12px; }\n.cleanup-pager { gap: 4px; color: var(--sub); white-space: nowrap; }\n.cleanup-rows { overflow: auto; overscroll-behavior: contain; max-height: clamp(145px, 36cqh, 363px); border-bottom: 1px solid var(--line); scrollbar-width: thin; scrollbar-color: var(--line) transparent; }\n.cleanup-row { display: grid; grid-template-columns: 16px minmax(0, 1fr) 26% auto; align-items: center; gap: 12px; padding: 9px 6px 9px 0; }\n.cleanup-row + .cleanup-row { border-top: 1px solid var(--rule); }\n.cleanup-row:hover { background: var(--surface); }\n.cleanup-row:has(input:checked) { background: var(--tint); }\n.cleanup-row input:focus-visible { outline-offset: -2px; outline-color: var(--ink); }\n.cleanup-row .profile { padding: 0; gap: 10px; }\n.cleanup-row .name { font-size: 14px; }\n.cleanup-row .avatar { width: 36px; height: 36px; }\n.cleanup-row .sign { margin-top: 0; font-size: 12px; }\n.cleanup-group, .cleanup-row time, .cleanup-empty { color: var(--sub); font-size: 13px; }\n.cleanup-empty { text-align: center; padding: 36px 14px; }\n.cleanup-count { margin-right: auto; white-space: nowrap; }\n.cleanup-count strong { color: var(--strong); }\n\n@container (max-width: 1160px) {\n  .page { --sidebar: 207px; --gutter: 32px; }\n  aside { padding-inline: 12px; }\n  .welcome-head { padding-left: 21px; }\n  .brand { font-size: 16px; gap: 9px; }\n  .brand img { width: 66px; }\n  aside .brand { padding-inline: 9px; }\n  .columns { grid-template-columns: 32px minmax(0,1fr) 23% 118px 40px; }\n  .profile { gap: 10px; }\n}\n@container (max-width: 960px) {\n  .page { --sidebar: 0px; --gutter: 24px; }\n  .welcome-head { padding-left: var(--gutter); }\n  .mobile { display: flex; }\n  aside { width: 232px; display: none; }\n  .open aside { display: flex; }\n  .open .scrim { display: block; position: fixed; inset: 0; z-index: 5; }\n  #workspace { padding-block: 25px 32px; }\n}\n@container (max-width: 820px) {\n  #toolbar { gap: 8px; }\n  .heading { display: block; }\n  .heading-row { gap: 6px; }\n  .brand-toggle img { width: 54px; }\n  #title { font-size: 22px; }\n  #title-count { font-size: 13px; padding: 0 6px; line-height: 21px; }\n  #subtitle { margin: 3px 0 0; }\n}\n@container (max-width: 740px) {\n  .columns { grid-template-columns: 28px minmax(0,1fr) 26% 36px; }\n  .date-label, #results:not(.cards) time { display: none; }\n  .actions { gap: 6px; }\n  #toolbar .btn { padding: 0 12px; }\n  #export span { display: none; }\n  #toolbar #cleanup { padding-inline: 9px; }\n  #selection { gap: 6px; padding: 11px; }\n  #selection .btn { padding-inline: 9px; }\n  .chosen { gap: 10px; }\n  #pagination { flex-wrap: wrap; justify-content: center; gap: 12px; padding-inline: 6px; }\n  .filters { gap: 8px; }\n  .search { flex: 1; min-width: 0; }\n}\n@container (max-width: 590px) {\n  .embedded #workspace.selecting #rows { padding-bottom: 138px; }\n  .embedded #selection { bottom: 100px; }\n  .page { --gutter: 16px; }\n  #workspace { padding-block: 22px 28px; }\n  #workspace.selecting { padding-bottom: 145px; }\n  #toolbar { align-items: center; gap: 9px; margin-bottom: 18px; }\n  #toolbar .actions { gap: 4px; }\n  .brand-toggle { gap: 1px; }\n  .brand-toggle img { width: 48px; }\n  .brand-toggle svg { width: 13px; }\n  #title { font-size: 19px; }\n  #subtitle { font-size: 11px; margin-top: 1px; }\n  #toolbar .btn { height: 34px; padding-inline: 9px; font-size: 13px; }\n  #sync svg { display: none; }\n  #toolbar #cleanup span { display: none; }\n  .cleanup-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }\n  .cleanup-fields label:first-child { grid-column: 1 / -1; }\n  .cleanup-fields select { padding: 0 22px 0 8px; font-size: 13px; }\n  .cleanup-fields label::after { right: 10px; }\n  .cleanup-head { flex-wrap: wrap; gap: 2px 6px; }\n  .cleanup-head label { gap: 7px; min-height: 36px; }\n  .cleanup-date-label { padding-right: 4px; }\n  .cleanup-scan { font-size: 12px; }\n  .cleanup-skip { display: grid; grid-template-columns: auto 1fr 1fr; gap: 10px 16px; padding: 14px 0; }\n  .cleanup-skip > span { grid-row: span 2; align-self: start; }\n  .cleanup-row { grid-template-columns: 16px minmax(0, 1fr) auto; gap: 8px; }\n  .cleanup-row .profile { gap: 7px; }\n  .cleanup-group { display: none; }\n  .cleanup-row time, .cleanup-head { font-size: 12px; }\n  .cleanup-pager { gap: 0; }\n  dialog:has(.cleanup) footer { padding: 14px 19px; gap: 7px; }\n  dialog:has(.cleanup) .btn { padding-inline: 11px; font-size: 13px; }\n  .filters { flex-wrap: wrap; justify-content: space-between; margin-bottom: 4px; }\n  .search { flex: auto; width: 100%; }\n  .switch .icon { height: 29px; width: 32px; }\n  .sort select { font-size: 13px; padding-left: 4px; }\n  #results:not(.cards) .columns { grid-template-columns: 28px minmax(0, 1fr) 34px; }\n  #results:not(.cards) .profile { padding-right: 9px; }\n  .group-label, #results:not(.cards) .tags { display: none; }\n  .avatar { width: 38px; height: 38px; }\n  .name { font-size: 14px; }\n  .sign, .remark { font-size: 12px; }\n  .row { min-height: 70px; }\n  #selection { width: min(365px, 95cqw); flex-wrap: wrap; justify-content: space-around; bottom: 10px; }\n  .chosen { width: calc(100% - 45px); justify-content: center; }\n  #selection [data-action=clear] { order: -1; }\n  #selection [data-action=export-selected] { order: 1; }\n  .intro .btn { padding: 0 12px; }\n  .welcome-head .brand { gap: 8px; }\n  .welcome-head .brand img { width: 61px; }\n  .welcome-head .plain { font-size: 13px; gap: 4px; }\n  .dialog-body { padding-inline: 19px; }\n  #toast { bottom: 135px; width: max-content; max-width: 90cqw; }\n}\n/* The in-page panel shares the same list. Keep its exit within reach while scrolling. */\n.embedded { overscroll-behavior: contain; }\n.embedded #workspace { padding-top: 0; }\n.embedded #toolbar, .embedded .welcome-head {\n  position: sticky; top: 0; z-index: 4; background: white;\n  padding-block: 24px 18px; margin-bottom: 4px;\n}\n.embedded aside .brand { height: 84px; padding-block: 2px 0; }\n.embedded [data-action=close-panel] { margin-left: 8px; position: relative; }\n.embedded [data-action=close-panel] svg { width: 21px; height: 21px; }\n.embedded [data-action=close-panel]::before {\n  content: \"\"; position: absolute; left: -10px; width: 1px; height: 18px; background: var(--line);\n}\n@container (max-width: 820px) {\n  .embedded #toolbar, .embedded .welcome-head { padding-block: 16px 12px; }\n  .embedded [data-action=close-panel] { margin-left: 4px; }\n  .embedded [data-action=close-panel]::before { display: none; }\n}\n@container (max-width: 430px) {\n  .embedded .page { min-width: 0; }\n  .embedded #workspace, .embedded .welcome-head { padding-inline: 12px; }\n  #toolbar { display: grid; grid-template-columns: 1fr auto; gap: 12px 6px; }\n  .brand-toggle { justify-self: start; gap: 3px; }\n  .brand-toggle img { width: 58px; }\n  #toolbar .actions { grid-column: 2; grid-row: 1; }\n  .heading { grid-column: 1 / -1; display: flex; justify-content: space-between; margin: 0; gap: 8px; }\n  #subtitle { font-size: 12px; margin: 0; }\n  .embedded #toolbar { padding-block: 10px 8px; }\n  .embedded #toolbar #export { padding-inline: 7px; }\n  .embedded #toolbar #cleanup { padding-inline: 8px; }\n  .cleanup-row .avatar { width: 28px; height: 28px; }\n  .cleanup-row .person-line { gap: 3px; }\n  .cleanup-pager .icon { width: 24px; }\n  .cleanup-head:has(.cleanup-pager:not([hidden])) .cleanup-date-label { display: none; }\n  .cleanup-rows { max-height: clamp(124px, 31cqh, 286px); }\n  .cleanup-count { font-size: 13px; }\n  .heading-row { gap: 8px; }\n  #pages { gap: 1px; }\n  #pages .icon { width: 28px; font-size: 12px; }\n  #pages small { padding: 0; }\n  #pagination { gap: 3px; padding: 6px 0; }\n  #coverage { flex-wrap: wrap; gap: 4px 10px; font-size: 12px; }\n  .embedded .welcome-head .brand { font-size: 14px; gap: 5px; }\n  .embedded .welcome-head .brand img { width: 52px; }\n}\n@container (max-height: 600px) {\n  .embedded #workspace #pagination { position: static; }\n  .embedded #selection { bottom: 10px; }\n  .embedded #workspace.selecting { padding-bottom: 120px; }\n  .embedded aside .brand, .embedded #account { height: auto; padding-block: 12px; }\n  .embedded .side-links { padding-block: 4px; }\n  .embedded .intro { padding-block: 10px; }\n  .embedded .hero { width: 132px; margin-bottom: 12px; }\n}\n@media (prefers-reduced-motion: reduce) {\n  * { transition: none !important; }\n}\n\n:host { width: 100%; height: 100%; display: block; color-scheme: light; }\n.embedded { width: 100%; height: 100%; container-type: size; transform: translateZ(0); }\n.page { width: 100%; height: 100%; overflow: auto; overscroll-behavior: contain; }\n.page:has(#modal[open]) { overflow: hidden; }\n#modal { max-width: calc(100vw - 24px); }\n";
  const template = [["div",{"id":"welcome","class":"welcome"},[["header",{"class":"welcome-head"},[["h1",{"class":"brand"},[["img",{"src":"assets/bilibili.svg","alt":"哔哩哔哩"},[]],["span",{},["关注管理器"]]]],["div",{"class":"actions"},[["button",{"class":"plain","data-action":"help"},[["i",{"data-icon":"help"},[]],"使用帮助"]]]]]],["main",{"class":"intro"},[["img",{"src":"assets/welcome.svg","class":"hero","width":"220","height":"130","alt":""},[]],["h2",{"id":"intro-title"},["正在连接 B 站"]],["p",{"id":"intro-note","role":"status"},["正在确认当前浏览器的登录状态…"]],["div",{"id":"intro-actions","class":"actions"},[]],["button",{"id":"demo","data-action":"demo","class":"link","hidden":""},["体验演示版",["i",{"data-icon":"arrow"},[]]]]]]]],["div",{"id":"manager","hidden":""},[["button",{"class":"scrim","data-action":"close-nav","aria-label":"收起侧栏"},[]],["aside",{"id":"sidebar"},[["div",{"class":"brand"},[["img",{"src":"assets/bilibili.svg","alt":"哔哩哔哩"},[]],["span",{},["关注管理器"]]]],["nav",{"aria-label":"筛选关注"},[["div",{"id":"scopes"},[]],["div",{"class":"group-head"},["我的分组",["button",{"class":"icon","data-action":"new-group","data-write":"","aria-label":"新建分组","title":"新建分组"},[["i",{"data-icon":"plus"},[]]]]]],["div",{"id":"groups"},[]]]],["div",{"class":"side-links"},[["a",{"class":"plain","href":"https://www.bilibili.com/","target":"_blank","rel":"noopener noreferrer"},[["i",{"data-icon":"tv"},[]],"打开 B 站",["i",{"data-icon":"external"},[]]]],["button",{"class":"plain","data-action":"help"},[["i",{"data-icon":"help"},[]],"使用帮助"]]]],["div",{"id":"account"},[]]]],["main",{"id":"workspace"},[["header",{"id":"toolbar"},[["button",{"class":"mobile brand-toggle","data-action":"open-nav","aria-label":"展开侧栏","title":"展开侧栏"},[["img",{"src":"assets/bilibili.svg","alt":""},[]],["i",{"data-icon":"down"},[]]]],["div",{"class":"heading"},[["div",{"class":"heading-row"},[["h1",{"id":"title"},[]],["span",{"id":"title-count"},[]]]],["span",{"id":"subtitle"},[]]]],["div",{"class":"actions"},[["button",{"data-action":"export","aria-label":"导出","class":"btn","id":"export"},[["i",{"data-icon":"download"},[]],["span",{},["导出"]]]],["button",{"data-action":"cleanup","aria-label":"批量清理","title":"批量清理","class":"btn","id":"cleanup"},[["i",{"data-icon":"broom"},[]],["span",{},["批量清理"]]]],["button",{"data-action":"sync","class":"btn primary","id":"sync"},[]]]]]],["div",{"id":"warning","role":"status","hidden":""},[]],["div",{"class":"filters"},[["label",{"class":"search"},[["i",{"data-icon":"search"},[]],["input",{"id":"query","type":"search","placeholder":"搜索 UP 主、UID、分组或备注","aria-label":"搜索关注","autocomplete":"off","maxlength":"150"},[]],["kbd",{},["/"]],["button",{"data-action":"reset-search","class":"icon","aria-label":"清除搜索"},[["i",{"data-icon":"close"},[]]]]]],["label",{"class":"sort"},[["select",{"id":"sort","aria-label":"排序方式"},[["option",{"value":"recent"},["最近关注"]],["option",{"value":"oldest"},["最早关注"]],["option",{"value":"name"},["昵称顺序"]]]],["i",{"data-icon":"down"},[]]]],["div",{"class":"switch","role":"group","aria-label":"显示方式"},[["button",{"class":"icon","data-action":"list","title":"列表视图","aria-label":"列表视图","aria-pressed":"true"},[["i",{"data-icon":"list"},[]]]],["button",{"class":"icon","data-action":"cards","title":"卡片视图","aria-label":"卡片视图","aria-pressed":"false"},[["i",{"data-icon":"grid"},[]]]]]]]],["div",{"id":"coverage","hidden":""},[["span",{},[]],["button",{"data-action":"read-all","class":"link"},[]]]],["section",{"id":"results","aria-label":"关注列表"},[["div",{"class":"table-head columns"},[["input",{"id":"page-check","type":"checkbox","aria-label":"选择本页","title":"选择本页"},[]],["span",{"class":"up-label"},["UP 主"]],["span",{"class":"group-label"},["所在分组"]],["span",{"class":"date-label"},["关注时间"]],["span",{"class":"op-label"},["操作"]],["label",{"for":"page-check","class":"select-page"},["选择本页"]],["span",{"id":"result-count","aria-live":"polite"},[]]]],["div",{"id":"rows"},[]],["div",{"id":"empty","hidden":""},[]],["footer",{"id":"pagination"},[["label",{},[["span",{"id":"total","role":"status"},[]],["span",{"class":"page-size"},[["select",{"id":"size","aria-label":"每页数量"},[["option",{"value":"20"},["20 条 / 页"]],["option",{"value":"30"},["30 条 / 页"]]]],["i",{"data-icon":"down"},[]]]]]],["div",{"id":"pages","role":"navigation","aria-label":"关注列表分页"},[]]]]]],["div",{"id":"selection","hidden":"","role":"region","aria-label":"批量操作"},[]]]]]],["dialog",{"id":"modal","aria-labelledby":"dialog-title"},[]],["div",{"role":"status","id":"toast","hidden":""},[]]];

  function style(text) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    return sheet;
  }
  function build(parent, children) {
    for (const child of children) {
      if (typeof child === 'string') { parent.append(child); continue; }
      const [tag, attributes, content] = child;
      const node = document.createElement(tag);
      for (const [key, value] of Object.entries(attributes)) {
        node.setAttribute(key, key === 'src' ? images[value] : value);
      }
      build(node, content);
      parent.append(node);
    }
  }

  // All DOM bindings and account data stay inside this instance. There is no
  // page message bridge, remote code, or shared localStorage.
  function createManager(view, dismiss) {
    const root = view.attachShadow({ mode: 'closed' });
    root.adoptedStyleSheets = [style(managerStyles)];
    const viewport = document.createElement('div');
    viewport.className = 'embedded';
    const pane = document.createElement('div');
    pane.className = 'page';
    build(pane, template);
    viewport.append(pane);
    root.append(viewport);
    const lifecycle = new AbortController();
    let disposed = false;
    let panelVisible = false;
    const storage = {
      get(key) { return { [key]: GM_getValue(key, {}) }; },
      set(entries) {
        for (const [key, value] of Object.entries(entries)) GM_setValue(key, value);
      },
      remove(key) { GM_deleteValue(key); },
    };

    const { icon } = (() => {
      const shapes = {
        more: 'M5 12h.01M12 12h.01M19 12h.01',
        users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M17 3.4a4 4 0 0 1 0 7.3 M22 21v-2a4 4 0 0 0-3-3.9',
        mutual: 'M3 8h17l-4-4 M21 16H4l4 4',
        following: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M15 10h7m-3-3 3 3-3 3',
        star: 'M11 3a1.1 1.1 0 0 1 2 0l2.6 5.2 5.6.9a1 1 0 0 1 .6 1.7l-4.1 4 .9 5.8a1 1 0 0 1-1.5 1L12 19l-5.1 2.6a1 1 0 0 1-1.5-1l.9-5.8-4.1-4a1 1 0 0 1 .6-1.7l5.6-.9Z',
        note: 'M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6 M10 14l.5-3 8.2-8.2a1.8 1.8 0 0 1 2.5 2.5L13 13.5Z',
        folder: 'M3 8V6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Zm0 1h18',
        ungrouped: 'M3 8V6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8ZM9 13h6',
        help: 'M22 12a10 10 0 1 1-20 0a10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 2.83 1.6 1.6 0 0 0-1 1.67 M12 17h.01',
        arrow: 'M4 12h16m-6-6 6 6-6 6',
        sync: 'M3 11a9 9 0 0 1 15.7-5L21 9M21 4v5h-5 M21 13a9 9 0 0 1-15.7 5L3 15m0 5v-5h5',
        external: 'M13 4h7v7m0-7L10 14M9 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3',
        tv: 'm8 2 4 4 4-4 M5 6h14q3 0 3 3v9q0 3-3 3H5q-3 0-3-3V9q0-3 3-3ZM8 12v3m8-3v3',
        plus: 'M12 5v14M5 12h14',
        close: 'M6 6l12 12M18 6 6 18',
        download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
        broom: 'm15 9 6-6m-10 6 2-2 5 5-2 2M2 17c4-1 5-4 8-8l6 6c-1 3-3 5-5 6-4 0-7-2-9-4Zm8-1-3 3m6-1-2 3m5 0h6',
        list: 'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
        grid: 'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM15 3h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1ZM4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1ZM15 14h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1Z',
        menu: 'M3 5h18M3 12h18M3 19h18',
        left: 'm15 6-6 6 6 6',
        right: 'm9 6 6 6-6 6',
        down: 'm6 9 6 6 6-6',
        sort: 'M8 4v16m-4-4 4 4 4-4M16 20V4m-4 4 4-4 4 4',
        search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
        unfollow: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M16 10h6',
        check: 'M4 12l5 5L20 6',
        csv: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 9h18M3 15h18M10 9v12',
        json: 'M9 3H8a2 2 0 0 0-2 2v4q0 3-3 3 3 0 3 3v4a2 2 0 0 0 2 2h1m6-18h1a2 2 0 0 1 2 2v4q0 3 3 3-3 0-3 3v4a2 2 0 0 1-2 2h-1',
      };

      // Construct icons only from the static path table, never from API content.
      function icon(name) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.dataset.icon = name;
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', shapes[name]);
        svg.append(path);
        return svg;
      }
      return { icon };
    })();

    const { $, el, button, glyphButton, checkbox, external, avatar, clipped, toast, dialog, showDialog } = (() => {
      const $ = selector => pane.querySelector(selector);
      function el(tag, className, ...content) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        node.append(...content.filter(child => child !== undefined && child !== null));
        return node;
      }
      function button(action, label, glyph, cls = 'btn') {
        const b = el('button', cls);
        b.type = 'button';
        b.dataset.action = action;
        if (glyph) b.append(icon(glyph));
        if (label) b.append(label);
        return b;
      }
      function glyphButton(action, label, glyph) {
        const b = button(action, '', glyph, 'icon');
        b.title = label;
        b.setAttribute('aria-label', label);
        return b;
      }
      function checkbox(label, value) {
        const input = el('input');
        input.type = 'checkbox';
        input.value = value;
        input.setAttribute('aria-label', label);
        return input;
      }
      function external(url, label, cls = 'link') {
        const link = el('a', cls, label);
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
      }
      function avatar(person) {
        const wrap = el('span', 'avatar', Array.from(person.name)[0] || 'B');
        if (person.face) {
          const img = el('img');
          img.alt = '';
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          img.addEventListener('error', () => img.remove(), { once: true });
          img.src = images[person.face] || person.face;
          wrap.append(img);
        }
        return wrap;
      }
      function clipped(text, className = '') {
        const span = el('span', 'clip ' + className, text);
        span.title = text;
        return span;
      }
      let timer;
      function toast(text) {
        clearTimeout(timer);
        const node = $('#toast');
        node.textContent = text;
        node.hidden = false;
        timer = setTimeout(() => { node.hidden = true; }, 3500);
      }

      const dialog = $('#modal');
      function showDialog(title, body, { submit, danger, onSubmit, cancel = '取消', busy = false } = {}) {
        const heading = el('h2', '', title);
        heading.id = 'dialog-title';
        const header = el('header', '', heading);
        const footer = el('footer');
        if (!busy) {
          const close = glyphButton('cancel', '关闭', 'close');
          close.onclick = () => dialog.close();
          header.append(close);
          const dismiss = button('cancel', submit ? cancel : '知道了', null, submit ? 'btn' : 'btn primary');
          dismiss.onclick = () => dialog.close();
          footer.append(dismiss);
        }
        const message = el('div', 'dialog-error');
        message.setAttribute('role', 'alert');
        if (submit) {
          const confirm = button('confirm', submit, null, danger ? 'btn danger' : 'btn primary');
          confirm.onclick = async event => {
            if (!event.isTrusted || !panelVisible || disposed || !dialog.open) return;
            if (confirm.disabled) return;
            confirm.disabled = true;
            try {
              await onSubmit(message);
            } catch (error) {
              message.textContent = error.message || '操作失败，请稍后重试。';
            } finally {
              confirm.disabled = false;
            }
          };
          footer.append(confirm);
        }
        dialog.oncancel = busy ? event => event.preventDefault() : null;
        dialog.replaceChildren(header, el('div', 'dialog-body', body, message), footer);
        if (!dialog.open) dialog.showModal();
        return footer;
      }
      return { $, el, button, glyphButton, checkbox, external, avatar, clipped, toast, dialog, showDialog };
    })();

    const { groupNames, countsFor, filterItems, cleanupDefaults, byLastPost, cleanupCandidates, exportCsv, exportJson } = (() => {
      const byName = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
      const isCustom = id => /^[1-9]\d*$/.test(id);
      const noteOf = (item, notes) => Object.hasOwn(notes, item.id) ? String(notes[item.id] ?? "") : "";
      const normalize = value => String(value ?? "").normalize("NFKC").toLowerCase();
      const spaceUrl = item => "https://space.bilibili.com/" + encodeURIComponent(item.id);

      function customIds(item) {
        return [...new Set((item.groups ?? []).map(String).filter(isCustom))];
      }

      function groupIndex(groups) {
        return new Map(groups.map(group => [String(group.id), group.name]));
      }

      function labels(ids, index) {
        return ids.map(id => index.get(id) || `分组 ${id}`);
      }

      function groupNames(item, groups = []) {
        return labels(customIds(item), groupIndex(groups));
      }

      // Filtering and sidebar counts must agree, including when one UP belongs to many groups.
      function scopesFor(item, ids, note) {
        const scopes = ["all"];
        scopes.push(item.mutual ? "mutual" : "following");
        if (item.special) scopes.push("special");
        if (note.trim()) scopes.push("noted");
        if (!ids.length) scopes.push("ungrouped");
        for (const id of ids) scopes.push(`group:${id}`);
        return scopes;
      }

      function countsFor(items, notes = {}) {
        const counts = { all: 0, mutual: 0, following: 0, special: 0, ungrouped: 0, noted: 0 };
        for (const item of items) {
          for (const scope of scopesFor(item, customIds(item), noteOf(item, notes))) {
            counts[scope] = (counts[scope] ?? 0) + 1;
          }
        }
        return counts;
      }

      function timestamp(item) {
        const seconds = Number(item.mtime);
        return seconds > 0 && seconds <= 8640000000000 ? seconds : 0;
      }

      function filterItems(items, {
        scope = "all", query = "", sort = "recent", notes = {}, groups = [],
      } = {}) {
        const words = normalize(query).split(/\s+/u).filter(Boolean);
        const index = groupIndex(groups);
        const results = items.filter(item => {
          const ids = customIds(item);
          const note = noteOf(item, notes);
          if (!scopesFor(item, ids, note).includes(scope)) return false;
          if (!words.length) return true;
          const text = normalize([item.name, item.id, item.sign, note, ...labels(ids, index)].join("\n"));
          return words.every(word => text.includes(word));
        });
        if (sort === "name") return results.sort((a, b) => byName.compare(a.name, b.name));
        return results.sort((a, b) => {
          const left = timestamp(a), right = timestamp(b);
          if (!left || !right) return Number(!left) - Number(!right);
          return sort === "oldest" ? left - right : right - left;
        });
      }

      const cleanupDefaults = Object.freeze({ special: true, mutual: true, noted: true, grouped: false });

      // Compare calendar dates inclusively and clamp May 31 minus three months
      // to the last day of February. Midnight on the next day is excluded.
      function cutoff(months, today) {
        const limit = new Date(today.getFullYear(), today.getMonth() - months + 1, 0);
        limit.setDate(Math.min(today.getDate(), limit.getDate()) + 1);
        return limit.getTime() / 1000;
      }

      function byLastPost(items, posts, months, today = new Date()) {
        if (!months) return items;
        const limit = cutoff(months, today);
        return items.filter(item => {
          const published = posts.get(item.id);
          return Number.isSafeInteger(published) && published > 0 && published < limit;
        });
      }

      function cleanupCandidates(items, { skip = cleanupDefaults, notes = {}, months = 0, today = new Date() } = {}) {
        const limit = cutoff(months, today);
        return items.filter(item => {
          if (skip.special && item.special || skip.mutual && item.mutual) return false;
          if (skip.noted && noteOf(item, notes).trim() || skip.grouped && customIds(item).length) return false;
          const time = timestamp(item);
          return !months || (time > 0 && time < limit);
        });
      }

      function localTime(item) {
        const seconds = timestamp(item);
        if (!seconds) return "";
        const date = new Date(seconds * 1000);
        const pad = value => String(value).padStart(2, "0");
        return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-")
          + " " + [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(":");
      }

      function csvField(value) {
        let text = String(value ?? "");
        // Quoting alone does not prevent spreadsheets from evaluating a formula.
        if (/^(?:[\t\r\n]|[\s\p{Cc}\p{Cf}]*[=+@-])/u.test(text.normalize("NFKC"))) text = "'" + text;
        return '"' + text.replaceAll('"', '""') + '"';
      }

      function exportCsv(items, groups = [], notes = {}) {
        const index = groupIndex(groups);
        const rows = [["UID", "昵称", "个人空间", "分组", "互相关注", "特别关注", "关注时间", "签名", "认证", "备注"]];
        for (const item of items) {
          const id = String(item.id);
          // Preserve leading zeros and IDs exceeding Excel's 15 significant digits.
          const uid = /^(?:0\d+|\d{16,})$/.test(id) ? "'" + id : id;
          rows.push([
            uid, item.name, spaceUrl(item), labels(customIds(item), index).join("、"),
            item.mutual ? "是" : "否", item.special ? "是" : "否", localTime(item), item.sign,
            item.verified, noteOf(item, notes),
          ]);
        }
        return "\uFEFF" + rows.map(row => row.map(csvField).join(",")).join("\r\n") + "\r\n";
      }

      function exportJson(items, groups = [], notes = {}) {
        const index = groupIndex(groups);
        const used = new Set();
        const entries = items.map(item => {
          const ids = customIds(item);
          for (const id of ids) used.add(id);
          return {
            id: String(item.id), name: item.name, url: spaceUrl(item), face: item.face,
            sign: item.sign, verified: item.verified, mtime: timestamp(item),
            mutual: Boolean(item.mutual), special: Boolean(item.special),
            groups: (item.groups ?? []).map(String), groupNames: labels(ids, index),
            note: noteOf(item, notes),
          };
        });
        return JSON.stringify({
          version: 1,
          groups: [...used].map(id => ({ id, name: index.get(id) || `分组 ${id}` })),
          items: entries,
        }, null, 2);
      }
      return { groupNames, countsFor, filterItems, cleanupDefaults, byLastPost, cleanupCandidates, exportCsv, exportJson };
    })();

    const { memberships, planGroups, runQueue } = (() => {
      // A partially selected group is left unchanged on each member until explicitly edited.
      const memberships = person => [...person.groups, ...(person.special ? ['-10'] : [])];

      function planGroups(people, changes) {
        const result = [];
        for (const person of people) {
          const previous = memberships(person);
          const next = new Set(previous);
          for (const [id, active] of changes) {
            if (active) next.add(id);
            else next.delete(id);
          }
          if (next.size !== previous.length || previous.some(id => !next.has(id))) {
            result.push({ person, previous, next: [...next] });
          }
        }
        return result;
      }

      // A stop request only affects future jobs. Never abort or repeat an in-flight write.
      async function runQueue(jobs, write, { onStep, stop, delay = 1500 }) {
        let count = 0;
        let error;
        for (const job of jobs) {
          if (stop()) break;
          if (count && delay) await new Promise(resolve => setTimeout(resolve, delay));
          if (stop()) break;
          try {
            onStep(job, count);
            await write(job);
            count++;
          } catch (failure) {
            error = failure;
            break;
          }
        }
        return { count, error };
      }
      return { memberships, planGroups, runQueue };
    })();

    const { demoData } = (() => {
      const samples = [
        ['海盐放映室', '把喜欢的电影，讲给同样喜欢电影的你。', [1], 's'],
        ['柴柴的厨房', '今天也要好好吃饭！每周更新家常菜。', [2], 'm'],
        ['星野观测站', '仰望星空，记录每一个晴朗的夜晚。', [3, 4], ''],
        ['阿森摄影手记', '城市漫游 / 胶片 / 摄影教程', [4], ''],
        ['桃子汽水不加冰', '画画、手帐，还有一点点碎碎念。', [], 'm'],
        ['咖啡研究所', '分享一杯好咖啡，从手冲开始。', [2], ''],
        ['像素航线', '用代码和想象力制作独立游戏', [3], 's'],
        ['鸡蛋卷同学', '生活的灵感往往来自一顿早饭', [], ''],
        ['山海徒步日记', '在路上，慢慢走。', [4, 5], 'sm'],
        ['熊猫学设计', '插画和设计入门笔记', [3], ''],
        ['小绿龙说数码', '有趣的硬件拆解与实测', [3], ''],
        ['落日唱片行', '每周分享一张值得听的唱片', [1], 's'],
        ['鲸鱼不熬夜', '睡前的故事与声音', [], ''],
        ['木木的烘焙箱', '蛋糕、面包和四季的果酱', [2], ''],
        ['深空笔记', '聊一聊天文学的最新发现', [3], 'm'],
        ['海岸线以北', '拍下我眼中的蓝色星球', [4, 5], ''],
        ['兔子小画桌', '从零开始学水彩', [3], ''],
        ['周末野餐社', '欢迎带上你的朋友和面包', [2, 5], 'm'],
        ['轨道之外', '太空主题游戏与科幻短片', [1], ''],
        ['豆花要加糖', '甜品探店和旅行日常', [2], ''],
        ['向北旅行', '从一座雪山到另一座雪山', [5], 's'],
        ['熊猫观察员', '一起认识神奇的野生动物', [3], ''],
        ['小小植物志', '阳台种植和植物观察', [], ''],
        ['晚风电台', '今天听点什么？', [1], ''],
      ];

      function demoData() {
        const groups = ['影音娱乐', '美食生活', '科技知识', '摄影创作', '旅行户外']
          .map((name, i) => ({ id: String(i + 1), name }));
        const items = samples.map(([name, sign, tags, flags], i) => ({
          id: String(80100001 + i), name, sign,
          face: 'assets/avatars/' + (i % 12 + 1) + '.svg',
          groups: tags.map(String), mutual: flags.includes('m'), special: flags.includes('s'),
          verified: '', mtime: Math.floor(Date.now() / 1000) - (2 + i * 6 + i * i) * 86400,
          lastPost: i === 9 ? null : Math.floor(Date.now() / 1000) - ((i * 97 + 8) % 820) * 86400,
        }));
        return {
          account: { name: '演示账号', id: 'demo', face: 'assets/avatars/10.svg' },
          groups, items, notes: { 80100004: '准备跟着学调色的摄影老师', 80100016: '旅行拍照灵感' },
        };
      }
      return { demoData };
    })();

    const { pageSource, createPageCache } = (() => {
      // Page coordinates are scoped to a single account snapshot. A tag's positions
      // are independent from the main list, but both refer to the same profiles.
      function pageSource(total, groups, { scope, sort, query }) {
        if (query.trim() || sort === 'name') return null;
        const reverse = sort === 'oldest';
        if (scope === 'all' || (scope === 'ungrouped' && !groups.some(g => Number(g.id) > 0))) {
          return { tagId: '-20', total, reverse };
        }
        const tagId = scope === 'special' ? '-10' : scope.startsWith('group:') ? scope.slice(6) : null;
        const group = groups.find(g => g.id === tagId);
        if (group?.count == null) return null;
        return { tagId, total: group.count, reverse };
      }

      function createPageCache(total) {
        const profiles = new Map();
        const indexes = new Map();
        const changed = () => new Error('关注列表有变化，请重新同步。');

        async function load(source, page, size, read, signal) {
          const { tagId, reverse } = source;
          const offset = (page - 1) * size;
          const count = Math.min(size, source.total - offset);
          if (!Number.isSafeInteger(offset) || offset < 0 || count < 0 || ![20, 30, 50].includes(size)) throw changed();
          signal.throwIfAborted();
          if (!count) return [];
          const start = reverse ? source.total - offset - count : offset;
          const end = start + count;
          const index = indexes.get(tagId) || { ids: new Map(), positions: new Map() };
          const pending = new Map();
          const positions = new Map();
          // Oldest-first can straddle two server pages when the final page is short.
          // Skip ranges already read, even if the user changed the page size.
          for (let pos = start; pos < end; pos++) {
            if (index.ids.has(pos) || pending.has(pos)) continue;
            const pn = Math.floor(pos / size) + 1;
            const base = (pn - 1) * size;
            const rows = await read({ tagId, page: pn, size, signal });
            signal.throwIfAborted();
            if (rows.length !== Math.min(size, source.total - base)) throw changed();
            for (const [n, row] of rows.entries()) {
              const at = base + n;
              const prior = index.positions.get(row.id) ?? positions.get(row.id);
              if ((prior != null && prior !== at) || (index.ids.has(at) && index.ids.get(at) !== row.id)) throw changed();
              if (tagId === '-10' && !row.special) throw changed();
              if (Number(tagId) > 0 && !row.groups.includes(tagId)) throw changed();
              pending.set(at, row);
              positions.set(row.id, at);
            }
          }
          // Commit only when every required response passed validation.
          for (const [pos, row] of pending) {
            const existing = profiles.get(row.id);
            if (existing) Object.assign(existing, row);
            else profiles.set(row.id, row);
            index.ids.set(pos, row.id);
            index.positions.set(row.id, pos);
          }
          indexes.set(tagId, index);
          const rows = Array.from({ length: count }, (_, n) => profiles.get(index.ids.get(start + n)));
          return reverse ? rows.reverse() : rows;
        }

        return {
          load,
          get total() { return total; },
          invalidateGroup(id) { indexes.delete(id); },
          remove(id) {
            if (!profiles.delete(id)) return;
            total--;
            // Removing a follow shifts offsets of every later page.
            indexes.delete('-20');
          },
          get complete() { return total === 0 || indexes.get('-20')?.ids.size === total; },
          get items() {
            if (!this.complete) return [...profiles.values()];
            const index = indexes.get('-20');
            return Array.from({ length: total }, (_, n) => profiles.get(index.ids.get(n)));
          },
        };
      }
      return { pageSource, createPageCache };
    })();

    const api = (() => {
      const ORIGIN = 'https://api.bilibili.com';
      const BULK_PAGE_SIZE = 50;
      const PAGE_DELAY = 700;
      const messages = new Map([
        [-101, '请先在当前浏览器登录 B 站，再同步关注。'],
        [-102, '当前 B 站账号状态异常，请到 B 站查看。'],
        [-111, '登录凭证已失效，请重新登录 B 站后再同步。'],
        [-352, 'B 站要求安全验证，请到 B 站完成验证后再同步。'],
        [-403, 'B 站拒绝了请求，请在网页端检查登录和账号状态。'],
        [22007, 'B 站限制了可查看的页数，请确认登录账号后再同步。'],
        [22101, '分组名含有 B 站不允许的字符。'],
        [22102, '分组数量已达 B 站上限。'],
        [22103, '分组名太长，请缩短后再试。'],
        [22104, 'B 站未找到该分组，请重新同步。'],
        [22105, '当前账号已不再关注这位 UP 主，请重新同步。'],
        [22106, '已有同名分组，请换一个名称。'],
        ['ACCOUNT_CHANGED', 'B 站账号已切换，请重新同步后再操作。'],
        ['GROUPS_CHANGED', '这位 UP 主的关注关系或分组已有变化，请重新同步后再编辑。'],
        ['INVALID_RESPONSE', 'B 站返回的数据不完整，请稍后重新同步。'],
        ['COOKIE_ACCESS', '无法核对 B 站登录状态，请检查油猴脚本访问 B 站的权限。'],
        ['NETWORK', '连接 B 站失败，请检查网络和油猴脚本访问 B 站的权限。'],
        ['TIMEOUT', '连接 B 站超时，请稍后重新同步。'],
      ]);

      class BiliError extends Error {}

      function problem(code, message) {
        if ([-412, -509, -799, 412, 429, 509].includes(code)) {
          message = 'B 站暂时限制了请求频率，请稍后再同步。';
        }
        return Object.assign(new BiliError(message || messages.get(code) || 'B 站请求失败（' + code + '）。'), { code });
      }

      function positiveId(value) {
        if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value);
        return typeof value === 'string' && /^[1-9]\d*$/.test(value) ? value : null;
      }

      function requireId(value) {
        const id = positiveId(value);
        if (!id) throw problem('INVALID_ID', '用户 UID 无效，请重新同步。');
        return id;
      }

      function avatar(value) {
        if (typeof value !== 'string' || !value) return '';
        try {
          const url = new URL(value, ORIGIN);
          const allowed = url.hostname.endsWith('.hdslb.com') || url.hostname.endsWith('.biliimg.com');
          if (!['https:', 'http:'].includes(url.protocol) || !allowed ||
              url.username || url.password || url.port) return '';
          url.protocol = 'https:';
          return url.href;
        } catch {
          return '';
        }
      }

      async function request(path, { query, form, signal } = {}) {
        signal?.throwIfAborted();
        const url = new URL(path, ORIGIN);
        if (query) url.search = new URLSearchParams(query);
        const timeout = AbortSignal.timeout(15000);
        let payload;
        try {
          const response = await apiRequest(url, {
            method: form ? 'POST' : 'GET',
            body: form ? new URLSearchParams(form) : undefined,
            credentials: 'include',
            cache: 'no-store',
            redirect: 'error',
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
          });
          if (!response.ok) throw problem(response.status, 'B 站请求失败（HTTP ' + response.status + '）。');
          payload = JSON.parse(await response.text(), (key, value, context) => {
            // Preserve numeric UIDs even if Bilibili starts returning >53-bit IDs.
            if ((key === 'mid' || key === 'tagid') && typeof value === 'number' && !Number.isSafeInteger(value)) {
              return positiveId(context?.source);
            }
            return value;
          });
          if (!Number.isSafeInteger(payload?.code)) throw problem('INVALID_RESPONSE');
        } catch (error) {
          signal?.throwIfAborted();
          let failure = error;
          if (timeout.aborted) failure = problem('TIMEOUT');
          else if (error instanceof SyntaxError) failure = problem('INVALID_RESPONSE');
          else if (!(error instanceof BiliError)) failure = problem('NETWORK');
          // A lost acknowledgement does not imply the write failed. Never retry it.
          if (form) failure.message += ' 操作结果待确认，请先重新同步。';
          throw failure;
        }
        if (payload.code !== 0) throw problem(payload.code);
        return payload.data;
      }

      // Tampermonkey sends login credentials to the same fixed Bilibili API origin.
      // No cookie string is sent to the page, stored by the script or logged.
      const readPaths = new Set(['/x/web-interface/nav', '/x/web-interface/nav/stat', '/x/relation/tags',
        '/x/relation/tag', '/x/relation/relations', '/x/v2/medialist/resource/list']);
      const writePaths = new Set(['/x/relation/modify', '/x/relation/tags/addUsers', '/x/relation/tag/create']);

      function apiRequest(url, { method, body, signal }) {
        signal.throwIfAborted();
        const visible = !disposed && panelVisible && view.isConnected && pathOwner();
        const read = method === 'GET' && !body && readPaths.has(url.pathname);
        const submit = method === 'POST' && writing && !state.demo && !state.locked &&
          !stopRequested && body && writePaths.has(url.pathname);
        if (!visible || url.origin !== ORIGIN || (!read && !submit)) throw problem('INVALID_RESPONSE');
        return new Promise((resolve, reject) => {
          let request;
          function finish(callback, value) {
            signal.removeEventListener('abort', cancel);
            callback(value);
          }
          function cancel() {
            reject(signal.reason);
            request?.abort();
          }
          signal.addEventListener('abort', cancel, { once: true });
          try {
            request = GM_xmlhttpRequest({
              method, url: url.href, redirect: 'error', nocache: true,
              headers: body ? { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' } : {},
              data: body?.toString(),
              onload(response) {
                const status = response.status;
                finish(resolve, { ok: status >= 200 && status < 300, status, text: () => response.responseText });
              },
              onerror() { finish(reject, problem('NETWORK')); },
              ontimeout() { finish(reject, problem('TIMEOUT')); },
              onabort() { finish(reject, signal.reason || problem('NETWORK')); },
            });
          } catch (error) {
            finish(reject, error);
          }
        });
      }

      async function cookie(name) {
        if (name !== 'DedeUserID' && !(name === 'bili_jct' && writing && panelVisible)) {
          throw problem('COOKIE_ACCESS');
        }
        // Limit reads to the visible account ID, plus the CSRF value at manual submit.
        if (window.cookieStore?.get) {
          try {
            const entry = await window.cookieStore.get(name);
            if (entry) return entry.value;
          } catch { /* Some userscript sandboxes do not expose Cookie Store. */ }
        }
        const prefix = name + '=';
        return document.cookie.split(';').map(part => part.trim())
          .find(part => part.startsWith(prefix))?.slice(prefix.length);
      }

      async function checkOwner(ownerId) {
        const uid = await cookie('DedeUserID');
        if (!uid) throw problem(-101);
        if (uid !== requireId(ownerId)) throw problem('ACCOUNT_CHANGED');
      }

      async function getAccount({ signal } = {}) {
        const account = await request('/x/web-interface/nav', { signal });
        if (!account?.isLogin) throw problem(-101);
        const id = requireId(account.mid);
        return { id, name: username(account, id), face: avatar(account.face) };
      }

      function username(profile, id) {
        return typeof profile.uname === 'string' && profile.uname ? profile.uname : 'UID ' + id;
      }

      async function getGroups({ signal, ownerId } = {}) {
        if (ownerId !== undefined) await checkOwner(ownerId);
        const data = await request('/x/relation/tags', { signal });
        if (ownerId !== undefined) await checkOwner(ownerId);
        if (!Array.isArray(data)) throw problem('INVALID_RESPONSE');
        const groups = new Map();
        for (const group of data) {
          const id = String(group?.tagid);
          if (id === '-20') continue; // Synthetic "all" group, never a write target.
          if ((!['-10', '0'].includes(id) && !positiveId(group?.tagid)) || typeof group.name !== 'string') {
            throw problem('INVALID_RESPONSE');
          }
          const count = group.count == null ? null : Number(group.count);
          groups.set(id, { id, name: group.name, count: Number.isSafeInteger(count) && count >= 0 ? count : null });
        }
        return [...groups.values()];
      }

      function pause(signal) {
        signal?.throwIfAborted();
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            signal?.removeEventListener('abort', cancel);
            resolve();
          }, PAGE_DELAY);
          function cancel() {
            clearTimeout(timer);
            reject(signal.reason);
          }
          signal?.addEventListener('abort', cancel, { once: true });
        });
      }

      function hasRelation(row) {
        return [2, 6].includes(Number(row?.attribute)) && (row.tag === null || Array.isArray(row.tag));
      }

      function membership(relation) {
        const tags = new Set();
        for (const tag of relation.tag ?? []) {
          if (tag === 0 || tag === '0') continue;
          if (tag !== -10 && tag !== '-10' && !positiveId(tag)) throw problem('INVALID_RESPONSE');
          tags.add(String(tag));
        }
        if (Number(relation.special) === 1) tags.add('-10');
        return tags;
      }

      function following(id, row, relation) {
        const tags = membership(relation);
        const verification = row.official_verify;
        const desc = typeof verification?.desc === 'string' ? verification.desc : '';
        const seconds = Number(relation.mtime ?? row.mtime);
        return {
          id,
          name: username(row, id),
          face: avatar(row.face),
          sign: typeof row.sign === 'string' ? row.sign.trim() : '',
          mtime: Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0,
          mutual: Number(relation.attribute) === 6,
          groups: [...tags].filter(positiveId),
          special: tags.has('-10'),
          verified: verification?.type >= 0 ? desc || '已认证' : '',
        };
      }

      // The owner's "all" group can return just profiles, with attribute=0 and
      // tag=null as placeholders. Resolve membership for the entire page in one GET.
      async function pageItems(rows, owner, seen, signal) {
        const profiles = new Map();
        for (const row of rows) {
          const id = positiveId(row?.mid);
          if (id && id !== owner && !seen.has(id)) profiles.set(id, row);
        }
        const missing = [...profiles.keys()].filter(id => !hasRelation(profiles.get(id)));
        let relations;
        if (missing.length) {
          relations = await request('/x/relation/relations', { query: { fids: missing.join(',') }, signal });
          if (!relations || typeof relations !== 'object') throw problem('INVALID_RESPONSE');
        }
        const items = [];
        for (const [id, row] of profiles) {
          const relation = hasRelation(row) ? row : relations[id];
          // Don't expose an unverifiable user as ungrouped or non-mutual.
          if (hasRelation(relation) && positiveId(relation.mid) === id) items.push(following(id, row, relation));
        }
        return items;
      }

      async function getFollowingCount(ownerId, { signal } = {}) {
        signal?.throwIfAborted();
        const owner = requireId(ownerId);
        await checkOwner(owner);
        const stats = await request('/x/web-interface/nav/stat', { signal });
        const total = stats?.following;
        if (!Number.isSafeInteger(total) || total < 0) throw problem('INVALID_RESPONSE');
        await checkOwner(owner);
        signal?.throwIfAborted();
        return total;
      }

      // The creator's video playlist is sorted newest first, including co-authored
      // submissions listed on that space. The primary uploader can be a collaborator.
      async function readLatestPosts(ownerId, ids, { signal, onResult }) {
        const owner = requireId(ownerId);
        let first = true;
        for (const value of new Set(ids)) {
          signal.throwIfAborted();
          const id = target(owner, value);
          if (!first) await pause(signal);
          first = false;
          await checkOwner(owner);
          const data = await request('/x/v2/medialist/resource/list', {
            query: { type: 1, desc: true, mobi_app: 'web', tid: 0, ps: 1, with_current: false, biz_id: id },
            signal,
          });
          await checkOwner(owner);
          signal.throwIfAborted();
          // Only a positive publication time qualifies. Empty and unavailable lists
          // must never look like a video published at the Unix epoch.
          const videos = data?.media_list;
          if (!Array.isArray(videos) && !(videos == null && data?.total_count === 0)) throw problem('INVALID_RESPONSE');
          const row = videos?.[0];
          const time = row?.pubtime;
          const known = row?.type === 2 && (row.index == null || row.index === 0) &&
            Number.isSafeInteger(time) && time >= 1000000000 && time * 1000 <= Date.now();
          const empty = !videos?.length && data?.total_count === 0;
          onResult(id, known ? time : empty ? null : undefined);
        }
      }

      // A normal page turn reads exactly one slice, including any missing relations
      // for those profiles. Explicit list-wide operations can reuse the same reader.
      async function getFollowingPage(ownerId, {
        page = 1, size = 20, tagId = '-20', signal, seen = new Set(),
      } = {}) {
        signal?.throwIfAborted();
        const owner = requireId(ownerId);
        if (!Number.isSafeInteger(page) || page < 1 || ![20, 30, BULK_PAGE_SIZE].includes(size) ||
            (!['-20', '-10'].includes(tagId) && !positiveId(tagId))) throw problem('INVALID_RESPONSE');
        await checkOwner(owner);
        const data = await request('/x/relation/tag', {
          query: { tagid: tagId, pn: page, ps: size, order_type: '' },
          signal,
        });
        const rows = Array.isArray(data) ? data : data === null ? [] : data?.list;
        if (!Array.isArray(rows) || rows.length > size) throw problem('INVALID_RESPONSE');
        await checkOwner(owner);
        const items = await pageItems(rows, owner, seen, signal);
        await checkOwner(owner);
        signal?.throwIfAborted();
        return items;
      }

      async function getFollowings(ownerId, { signal, onProgress, tagId = '-20', groupCount } = {}) {
        const total = tagId === '-20' ? await getFollowingCount(ownerId, { signal }) : groupCount;
        if (!Number.isSafeInteger(total) || total < 0) throw problem('INVALID_RESPONSE');
        const seen = new Map();
        for (let page = 1; ; page++) {
          if (page > 1) await pause(signal);
          const items = await getFollowingPage(ownerId, { tagId, page, size: BULK_PAGE_SIZE, signal, seen });
          for (const item of items) seen.set(item.id, item);
          onProgress?.({ loaded: seen.size, total, page });
          // Some responses use a smaller page size than requested. Continue while
          // there is progress, but stop immediately on duplicate or empty pages.
          if (!items.length || seen.size >= total) break;
        }
        return { items: [...seen.values()], total, complete: seen.size === total };
      }

      async function write(ownerId, path, fields, verify) {
        const owner = requireId(ownerId);
        const current = await getAccount();
        if (current.id !== owner) throw problem('ACCOUNT_CHANGED');
        if (verify) await verify();
        const csrf = await cookie('bili_jct');
        await checkOwner(owner);
        if (!csrf) throw problem(-111);
        return request(path, { form: { ...fields, csrf } });
      }

      function target(ownerId, targetId) {
        const id = requireId(targetId);
        if (requireId(ownerId) === id) throw problem('SELF', '无法对自己执行此操作。');
        return id;
      }

      async function unfollow(ownerId, targetId) {
        await write(ownerId, '/x/relation/modify', { fid: target(ownerId, targetId), act: 2, re_src: 11 });
      }

      function groupSet(groupIds) {
        if (!Array.isArray(groupIds) || ![...groupIds].every(id => id === '-10' || id === -10 || positiveId(id))) {
          throw problem('INVALID_GROUP', '分组编号无效，请重新同步。');
        }
        return new Set(groupIds.map(String));
      }

      async function verifyGroups(id, expected) {
        const relations = await request('/x/relation/relations', { query: { fids: id } });
        const relation = relations?.[id];
        if (!hasRelation(relation) || positiveId(relation.mid) !== id) throw problem('GROUPS_CHANGED');
        const actual = membership(relation);
        if (actual.size !== expected.size || [...expected].some(tag => !actual.has(tag))) {
          throw problem('GROUPS_CHANGED');
        }
      }

      // Replaces all memberships. Pass '-10' to preserve special follows, [] to reset.
      // Compare against a snapshot just before writing. The API has no atomic CAS.
      async function setGroups(ownerId, targetId, groupIds, expectedIds) {
        const fids = target(ownerId, targetId);
        const tagids = [...groupSet(groupIds)].join(',') || '0';
        const expected = expectedIds === undefined ? null : groupSet(expectedIds);
        await write(ownerId, '/x/relation/tags/addUsers', { fids, tagids },
          expected && (() => verifyGroups(fids, expected)));
      }

      async function createGroup(ownerId, name) {
        const tag = typeof name === 'string' ? name.trim() : '';
        if (!tag || [...tag].length > 16) throw problem('INVALID_NAME', '分组名应为 1 到 16 个字符。');
        const data = await write(ownerId, '/x/relation/tag/create', { tag });
        const id = positiveId(data?.tagid);
        if (!id) throw problem('INVALID_RESPONSE', '未收到新分组的编号，请先重新同步。');
        return { id, name: tag };
      }
      return { checkOwner, getAccount, getGroups, getFollowingCount, readLatestPosts, getFollowingPage, getFollowings, unfollow, setGroups, createGroup };
    })();

    const extension = true;
    const embedded = true;
    const home = 'https://www.bilibili.com/';
    const scopes = [
      ['all', '全部关注', 'users'], ['following', '单向关注', 'following'], ['mutual', '互相关注', 'mutual'],
      ['special', '特别关注', 'star'], ['noted', '有备注', 'note'],
    ];
    const state = {
      account: null, items: [], groups: [], notes: {}, demo: false, scope: 'all', page: 1,
      selected: new Set(), results: [], visible: [], cards: false, warning: '', locked: false,
      cache: null, pageRows: [], size: 20, query: '', sort: 'recent', resultCount: 0,
    };
    let syncing;
    let reading;
    let prefetch;
    let postScan;
    const lastPosts = new Map();
    let requestedPage;
    let writing = false;
    let stopRequested = false;
    let sessionChanged = false;
    const noteKey = id => 'notes:' + id;
    const customGroups = () => state.groups.filter(g => Number(g.id) > 0);
    const dateText = seconds => {
      const date = new Date(seconds * 1000);
      if (!seconds || Number.isNaN(date.getTime())) return '时间未知';
      return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    };
    const timeText = () => new Date().toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' });
    const noteOf = p => state.notes[p.id] || '';

    function welcome(title, text, loading = false) {
      $('#welcome').hidden = false;
      $('#manager').hidden = true;
      $('#intro-title').textContent = title;
      $('#intro-note').textContent = text;
      const actions = $('#intro-actions');
      actions.replaceChildren();
      if (loading) {
        actions.append(button('cancel-sync', '停止同步'));
      } else if (extension) {
        const login = external(home, '前往 B 站登录', 'btn primary');
        login.append(icon('external'));
        actions.append(login, button('sync', '重新同步', 'sync'));
      }
      $('#demo').hidden = loading;
    }

    function resetSelection() {
      state.selected.clear();
      state.page = 1;
    }
    function clearSession() {
      cancelPrefetch();
      cancelRead();
      lastPosts.clear();
      dialog.close();
      state.account = null;
      state.demo = false;
      state.groups = [];
      state.cache = null;
      state.items = state.results = state.visible = state.pageRows = [];
      state.notes = {};
      state.locked = false;
      state.warning = '';
      state.scope = 'all';
      resetSelection();
      $('#query').value = state.query = '';
      $('#sort').value = state.sort = 'recent';
      for (const id of ['account', 'rows', 'groups', 'selection', 'scopes', 'modal', 'title', 'subtitle']) {
        $('#' + id).replaceChildren();
      }
      $('#manager').classList.remove('open');
    }
    function includeGroups() {
      const known = new Set(state.groups.map(g => g.id));
      for (const p of state.items) {
        for (const id of p.groups) {
          if (!known.has(id)) {
            known.add(id);
            state.groups.push({ id, name: '分组 ' + id });
          }
        }
      }
    }
    function openManager(data, demo = false) {
      clearSession();
      Object.assign(state, data, { demo });
      includeGroups();
      $('#welcome').hidden = true;
      $('#manager').hidden = false;
      $('#manager').classList.toggle('demo', demo);
      const info = el('div', 'identity', clipped(state.account.name, 'account-name'));
      if (!demo) info.append(el('small', '', 'UID ' + state.account.id));
      $('#account').replaceChildren(avatar(state.account), info);
      $('#sync').replaceChildren(...(demo ? ['退出演示'] : [icon('sync'), '同步关注']));
      $('#subtitle').textContent = demo ? '演示模式' : '上次同步 ' + timeText();
      render();
    }

    async function sync() {
      if (writing || syncing) return;
      cancelPrefetch();
      cancelRead();
      const previous = state.demo ? null : state.account?.id;
      const controller = new AbortController();
      const { signal } = controller;
      syncing = controller;
      if (!previous) clearSession();
      welcome('正在连接 B 站', '正在确认当前浏览器的登录状态…', true);
      try {
        const account = await api.getAccount({ signal });
        if (previous && account.id !== previous) clearSession();
        $('#intro-title').textContent = '正在加载关注';
        $('#intro-note').textContent = '正在读取第 1 页…';
        const key = noteKey(account.id);
        const [groups, total, saved] = await Promise.all([
          api.getGroups({ signal, ownerId: account.id }),
          api.getFollowingCount(account.id, { signal }),
          storage.get(key),
        ]);
        const cache = createPageCache(total);
        const pageRows = await cache.load({ tagId: '-20', total }, 1, state.size,
          options => api.getFollowingPage(account.id, options), signal);
        signal.throwIfAborted();
        openManager({ account, groups, notes: saved[key] || {}, pageRows,
          items: cache.items, cache: cache.complete ? null : cache });
        queueNextPage();
      } catch (error) {
        if (state.account && ![-101, 'ACCOUNT_CHANGED'].includes(error.code) && !sessionChanged) {
          $('#welcome').hidden = true;
          $('#manager').hidden = false;
          state.warning = (signal.aborted ? '已停止同步。' : error.message) + ' 当前仍为上次的名单，请重新同步后再操作。';
          state.locked = true;
          render();
        } else {
          clearSession();
          if (error.code === -101) {
            welcome('整理你的 B 站关注', '请在当前浏览器登录 B 站，回来点击「重新同步」即可管理关注。');
          } else if (sessionChanged) {
            welcome('登录状态已变化', '请确认当前 B 站账号，再重新同步。');
          } else {
            welcome(signal.aborted ? '已停止同步' : '暂时无法同步', signal.aborted ? '需要时可以重新同步关注。' : error.message);
          }
        }
      } finally {
        controller.abort();
        syncing = null;
        sessionChanged = false;
      }
    }

    function expireSession() {
      if (writing || syncing) {
        sessionChanged = true;
        stopRequested = true;
        syncing?.abort();
      } else if (state.account) {
        clearSession();
        welcome('登录状态已变化', '请确认当前 B 站账号，再重新同步。');
      }
    }

    async function validateSession() {
      const current = state.account;
      if (!current || syncing) return false;
      if (state.demo) return true;
      try {
        await api.checkOwner(current.id);
        return current === state.account && !syncing;
      } catch {
        if (current === state.account && !syncing) expireSession();
        return false;
      }
    }

    function restoreControls() {
      if ($('#query').value !== state.query) $('#query').value = state.query;
      $('#sort').value = state.sort;
      $('#size').value = String(state.size);
    }
    function cancelPostScan() {
      const job = postScan;
      postScan = null;
      job?.abort();
    }
    dialog.addEventListener('close', () => {
      if (!dialog.open) cancelPostScan();
    });
    function cancelRead() {
      cancelPostScan();
      if (!reading) return;
      const request = reading;
      reading = null;
      requestedPage = null;
      request.abort();
      $('#results').removeAttribute('aria-busy');
      $('#total').textContent = '共 ' + state.resultCount + ' 位';
      if (dialog.open) dialog.close();
    }
    function sourceFor(view) {
      return state.cache && pageSource(state.cache.total, state.groups, view);
    }
    function cancelPrefetch() {
      const next = prefetch;
      if (!next) return;
      prefetch = null;
      cancelAnimationFrame(next.frame);
      clearTimeout(next.timer);
      next.controller.abort();
    }

    // Give the current page a paint before fetching one adjacent page. Completing
    // a speculative request must never advance the cursor or schedule another.
    function queueNextPage() {
      cancelPrefetch();
      const source = sourceFor(state);
      if (!source || !panelVisible || document.hidden || reading || postScan || writing || state.locked ||
          state.page * state.size >= source.total) return;
      const { cache, size, account } = state;
      const page = state.page + 1;
      const next = { cache, source, page, size, controller: new AbortController() };
      prefetch = next;
      next.frame = requestAnimationFrame(() => {
        next.timer = setTimeout(async () => {
          if (prefetch !== next) return;
          if (document.hidden || !panelVisible || reading || writing || syncing || state.cache !== cache) {
            cancelPrefetch();
            return;
          }
          try {
            next.promise = cache.load(source, page, size,
              options => api.getFollowingPage(account.id, options), next.controller.signal);
            await next.promise;
            if (prefetch !== next) return;
            // Search and selection can use these profiles. Do not redraw visible
            // rows, move focus or reset the user's scroll position.
            state.items = cache.items;
            includeGroups();
            state.results = filterItems(state.items, state);
          } catch (error) {
            // Failed prefetch is retried only on demand. A changed login still
            // invalidates the entire snapshot immediately.
            if (prefetch === next && [-101, 'ACCOUNT_CHANGED'].includes(error.code)) expireSession();
          } finally {
            if (prefetch === next) prefetch = null;
          }
        }, 350);
      });
    }

    function takePrefetch(source, view) {
      const next = prefetch;
      if (source && next?.promise && next.cache === state.cache && next.size === view.size && next.page === view.page &&
          next.source.tagId === source.tagId && next.source.reverse === source.reverse && next.source.total === source.total) {
        prefetch = null;
        return next;
      }
      cancelPrefetch();
      return null;
    }
    async function onVisibilityChange() {
      if (document.hidden) return cancelPrefetch();
      if (panelVisible && await validateSession()) queueNextPage();
    }
    function readError(error) {
      if ([-101, 'ACCOUNT_CHANGED'].includes(error.code)) expireSession();
      else toast(error.message || '读取失败，请重试。');
    }
    async function changeView(changes, reset = false) {
      if (syncing || writing || !state.account || !panelVisible) return;
      cancelRead();
      const view = { page: 1, size: state.size, scope: state.scope, sort: state.sort, query: state.query, ...changes };
      const source = sourceFor(view);
      const next = takePrefetch(source, view);
      if (source) {
        const controller = next?.controller ?? new AbortController();
        const { signal } = controller;
        const cache = state.cache;
        const owner = state.account.id;
        reading = controller;
        requestedPage = changes.page;
        // A cached page or nearly finished prefetch should never flash a loader.
        const loadingTimer = setTimeout(() => {
          if (reading !== controller) return;
          $('#results').setAttribute('aria-busy', 'true');
          $('#total').textContent = '正在读取第 ' + view.page + ' 页…';
        }, 140);
        try {
          await api.checkOwner(owner);
          signal.throwIfAborted();
          const rows = await (next?.promise ?? cache.load(source, view.page, view.size,
            options => api.getFollowingPage(owner, options), signal));
          signal.throwIfAborted();
          state.items = cache.items;
          state.pageRows = rows;
          includeGroups();
        } catch (error) {
          if (!signal.aborted) {
            restoreControls();
            readError(error);
          }
          return;
        } finally {
          clearTimeout(loadingTimer);
          if (reading === controller) cancelRead();
        }
      }
      if (state.cache?.complete) state.cache = null;
      if (reset) state.selected.clear();
      Object.assign(state, view);
      restoreControls();
      render();
      pane.scrollTo(0, 0);
      queueNextPage();
    }

    // Only a deliberate whole-list action can start a scan. Typing, opening the
    // menu, switching views and refreshing the manager never call this.
    async function readAll(title) {
      cancelPrefetch();
      const cache = state.cache;
      if (!cache) return true;
      const owner = state.account.id;
      const group = sourceFor({ scope: state.scope, query: '', sort: 'recent' });
      const tagId = group?.tagId || '-20';
      const controller = new AbortController();
      const { signal } = controller;
      reading = controller;
      const progress = el('progress');
      const status = el('p', '', '正在读取关注…');
      const footer = showDialog(title, el('div', 'stack', status, progress), { busy: true });
      const stop = button('stop-read', '停止读取');
      stop.onclick = cancelRead;
      footer.append(stop);
      dialog.oncancel = event => { event.preventDefault(); cancelRead(); };
      try {
        const result = await api.getFollowings(owner, {
          signal, tagId, groupCount: group?.total,
          onProgress({ loaded, total }) {
            status.textContent = '已读取 ' + loaded + ' / ' + total + ' 位';
            progress.max = total || 1;
            progress.value = loaded;
          },
        });
        signal.throwIfAborted();
        if (!result.complete) throw new Error('未能读完关注，请重新同步。');
        if (tagId === '-20') {
          state.items = result.items;
          state.cache = null;
          $('#subtitle').textContent = '上次同步 ' + timeText();
        } else {
          for (let pos = 0; pos < result.total; pos += 50) {
            await cache.load(group, pos / 50 + 1, 50, () => result.items.slice(pos, pos + 50), signal);
          }
          state.items = cache.items;
        }
        includeGroups();
        render();
        return true;
      } catch (error) {
        if (!signal.aborted) readError(error);
        return false;
      } finally {
        if (reading === controller) cancelRead();
      }
    }

    async function selectAll() {
      const total = state.resultCount;
      if (total > state.results.length && !await readAll('正在选择全部关注')) return;
      if (total !== state.results.length) return toast('关注人数有变化，请重新选择。');
      updateSelection(state.results, true);
    }

    function navItem(id, name, glyph, count) {
      const node = button('scope', '', glyph, 'nav-item');
      node.dataset.scope = id;
      node.append(clipped(name));
      if (count != null) node.append(el('small', '', String(count)));
      if (id === state.scope) {
        node.setAttribute('aria-current', 'page');
        $('#title').textContent = name;
        $('#title-count').textContent = count ?? '';
      }
      return node;
    }
    function render() {
      const loaded = countsFor(state.items, state.notes);
      let counts = loaded;
      if (state.cache) {
        // Totals for relationships such as mutuals are unknown until all pages
        // are present. Never label a sample from the first page as the total.
        counts = { all: state.cache.total };
        if (!customGroups().length) counts.ungrouped = counts.all;
        if (loaded.noted === Object.keys(state.notes).length) counts.noted = loaded.noted;
        for (const group of state.groups) {
          if (group.id === '-10') counts.special = group.count;
          else if (Number(group.id) > 0) counts['group:' + group.id] = group.count;
        }
      }
      $('#scopes').replaceChildren(...scopes.map(([id, name, glyph]) => navItem(id, name, glyph, counts[id])));
      $('#groups').replaceChildren(navItem('ungrouped', '未分组', 'ungrouped', counts.ungrouped),
        ...customGroups().map(group => navItem('group:' + group.id, group.name, 'folder',
          counts['group:' + group.id] ?? (state.cache ? null : 0))));
      $('#warning').hidden = !state.warning;
      $('#warning').textContent = state.warning;
      $('[data-action="new-group"]').disabled = state.locked;
      state.results = filterItems(state.items, state);
      const source = sourceFor(state);
      state.resultCount = source?.total ?? state.results.length;
      const partial = state.cache && !source && (loaded[state.scope] ?? 0) !== counts[state.scope];
      $('#coverage').hidden = !partial;
      if (partial) {
        const group = sourceFor({ scope: state.scope, query: '', sort: 'recent' });
        const grouped = group && group.tagId !== '-20';
        const loadedCount = grouped ? loaded[state.scope] ?? 0 : state.items.length;
        $('#coverage span').textContent = '已加载 ' + loadedCount + ' / ' + (group?.total ?? state.cache.total) + ' 位';
        const action = state.query.trim() ? '搜索' : state.sort === 'name' ? '排序' : '筛选';
        $('#coverage button').textContent = action + (grouped ? '整个分组' : '全部关注');
      }
      const ids = new Set(state.results.map(p => p.id));
      if (source) state.pageRows = state.pageRows.filter(p => ids.has(p.id));
      for (const id of state.selected) if (!ids.has(id)) state.selected.delete(id);
      drawRows();
    }
    function profile(p, review = false) {
      const name = state.demo || review ? el('span', 'name clip', p.name) :
        external('https://space.bilibili.com/' + p.id, p.name, 'name clip');
      name.title = p.name + '  UID ' + p.id;
      const first = el('div', 'person-line', name);
      if (p.verified) {
        const badge = el('span', 'verified', icon('check'));
        badge.title = p.verified;
        first.append(badge);
      }
      if (p.mutual) {
        const mutual = el('span', 'mutual', icon('mutual'));
        mutual.title = '互相关注';
        first.append(mutual);
      }
      if (p.special) {
        const star = el('span', 'special', icon('star'));
        star.title = '特别关注';
        first.append(star);
      }
      const sub = review ? clipped(['UID ' + p.id, noteOf(p)].filter(Boolean).join(' · '), 'sign') :
        noteOf(p) ? el('span', 'remark clip', icon('note'), noteOf(p)) : clipped(p.sign || 'UID ' + p.id, 'sign');
      sub.title = [noteOf(p), p.sign, 'UID ' + p.id].filter(Boolean).join('\n');
      return el('div', 'profile', avatar(p), el('div', 'who', first, sub));
    }
    // Keep each disclosure in its own row so actions always resolve to the same UID.
    function rowActions(p) {
      const toggle = glyphButton('more', p.name + ' 的更多操作', 'more');
      const menu = el('div', 'row-menu');
      menu.popover = 'auto';
      menu.id = 'actions-' + p.id;
      toggle.popoverTargetElement = menu;
      toggle.setAttribute('aria-controls', menu.id);
      const note = button('note', noteOf(p) ? '编辑备注' : '添加备注', 'note', 'plain');
      const edit = button('edit-groups', '调整分组', 'folder', 'plain');
      const remove = button('unfollow', '取消关注', 'unfollow', 'plain');
      edit.disabled = remove.disabled = state.locked;
      menu.append(note, edit, remove);
      menu.addEventListener('beforetoggle', event => {
        if (event.newState === 'open') positionRowMenu(menu);
      });
      return el('div', 'row-actions', toggle, menu);
    }
    function row(p) {
      const check = checkbox('选择 ' + p.name, p.id);
      check.checked = state.selected.has(p.id);
      const node = el('article', 'row columns', check, profile(p));
      node.dataset.id = p.id;
      const tags = el('div', 'tags');
      const names = groupNames(p, state.groups);
      tags.title = names.join('、');
      if (!names.length) tags.append(el('span', 'ungrouped', '未分组'));
      if (names.length) tags.append(clipped(names.join(' / '), 'tag'));
      const date = el('time', '', dateText(p.mtime));
      node.append(tags, date, rowActions(p));
      return node;
    }
    function drawRows() {
      const { size, resultCount: total } = state;
      const partial = !$('#coverage').hidden;
      const pages = Math.max(1, Math.ceil(total / size));
      state.page = Math.min(state.page, pages);
      const page = state.page;
      state.visible = sourceFor(state) ? state.pageRows : state.results.slice((page - 1) * size, page * size);
      const cards = state.cards;
      $('#results').classList.toggle('cards', cards);
      for (const mode of ['list', 'cards']) $('[data-action="' + mode + '"]').setAttribute('aria-pressed', (mode === 'cards') === cards);
      $('#rows').replaceChildren(...state.visible.map(row));
      $('#export').disabled = !total;
      $('#cleanup').disabled = state.locked || (!total && !partial);
      $('#empty').hidden = total > 0;
      if (total) $('#empty').replaceChildren();
      $('.table-head').hidden = !total;
      $('#pagination').hidden = !total;
      if (!total) {
        const search = Boolean($('#query').value);
        const label = partial ? '已加载的关注中没有匹配项' : search ? '没有匹配的 UP 主'
          : state.scope === 'noted' ? '还没有添加备注' : '这里还没有关注的 UP 主';
        const empty = $('#empty');
        empty.replaceChildren(icon(search ? 'search' : 'users'), el('h3', '', label));
        if (search || state.scope !== 'all') {
          empty.append(button(search ? 'reset-search' : 'all', search ? '清除搜索' : '查看全部关注', '', 'link'));
        } else {
          empty.append(external(home, '去 B 站逛逛'));
        }
      }
      $('#total').textContent = '共 ' + total + ' 位';
      $('#result-count').textContent = '共 ' + total + ' 位';
      $('.up-label').textContent = $('#query').value ? 'UP 主（' + total + '）' : 'UP 主';
      const pager = $('#pages');
      pager.replaceChildren();
      function addPage(n, glyph, label) {
        const b = glyph ? glyphButton('page', label, glyph) : button('page', String(n), '', 'icon');
        b.dataset.page = n;
        b.disabled = n < 1 || n > pages;
        if (n === page) b.setAttribute('aria-current', 'page');
        pager.append(b);
      }
      addPage(page - 1, 'left', '上一页');
      let last = 0;
      for (let i = 1; i <= pages; i++) {
        if (i !== 1 && i !== pages && Math.abs(i - page) > 1) continue;
        if (last && i - last > 1) pager.append(el('small', '', '…'));
        addPage(i);
        last = i;
      }
      addPage(page + 1, 'right', '下一页');
      drawSelection();
    }

    function drawSelection() {
      const n = state.selected.size;
      const all = $('#page-check');
      const selectedHere = state.visible.filter(p => state.selected.has(p.id)).length;
      all.checked = selectedHere > 0 && selectedHere === state.visible.length;
      all.indeterminate = !all.checked && selectedHere > 0;
      for (const box of $('#rows').querySelectorAll('input')) box.checked = state.selected.has(box.value);
      const tray = $('#selection');
      tray.hidden = !n;
      $('#workspace').classList.toggle('selecting', n > 0);
      tray.replaceChildren();
      if (!n) return;
      const info = el('div', 'chosen', el('span', '', '已选 ', el('strong', '', String(n)), ' 位'));
      if (state.resultCount > n) info.append(button('select-all', '全选 ' + state.resultCount + ' 位', '', 'link'));
      const edit = button('edit-groups', '批量分组', 'folder', 'btn primary');
      const remove = button('unfollow', '取消关注', 'unfollow', 'btn destructive');
      edit.disabled = remove.disabled = state.locked;
      const exportButton = glyphButton('export-selected', '导出所选', 'download');
      tray.append(info, exportButton, edit, remove, glyphButton('clear', '取消选择', 'close'));
    }

    function editNote(person) {
      const input = el('textarea');
      input.rows = 4;
      input.maxLength = 200;
      input.placeholder = '写下关注原因、关键词或下次想看的内容';
      input.setAttribute('aria-label', '备注');
      input.value = noteOf(person);
      const owner = state.account.id;
      const body = el('div', 'stack', profile(person), input);
      showDialog(noteOf(person) ? '编辑备注' : '添加备注', body, {
        submit: '保存备注', onSubmit: async () => {
          if (!await validateSession()) return;
          const key = noteKey(owner);
          const notes = state.demo ? { ...state.notes } : (await storage.get(key))[key] || {};
          if (input.value.trim()) notes[person.id] = input.value.trim();
          else delete notes[person.id];
          if (!state.demo) await storage.set({ [key]: notes });
          if (state.account?.id !== owner) return;
          state.notes = notes;
          dialog.close();
          render();
          toast(notes[person.id] ? '备注已保存' : '备注已清除');
        },
      });
      input.focus();
    }
    function newGroup() {
      const input = el('input');
      input.type = 'text';
      input.maxLength = 16;
      input.placeholder = '输入分组名称';
      input.setAttribute('aria-label', '分组名称');
      const body = el('div', 'stack', input, el('p', 'hint', '分组名最多 16 个字符。'));
      showDialog('新建分组', body, {
        submit: '创建分组', onSubmit: async () => {
          const name = input.value.trim();
          if (!name) throw new Error('请输入分组名称。');
          if (state.groups.some(g => g.name === name)) throw new Error('已有同名分组，请换一个名称。');
          await processJobs([{ name }], '创建分组', async () => {
            const group = state.demo ? { name, id: String(state.groups.length + 1) } : await api.createGroup(state.account.id, name);
            state.groups.push({ ...group, count: 0 });
          });
        },
      });
      input.focus();
    }
    function updateGroupCounts(previous, next) {
      if (!state.cache) return;
      for (const group of state.groups) {
        const delta = Number(next.includes(group.id)) - Number(previous.includes(group.id));
        if (!delta) continue;
        if (group.count != null) group.count = Math.max(0, group.count + delta);
        state.cache.invalidateGroup(group.id);
      }
    }
    function editGroups(people) {
      const box = el('div', 'choices');
      const changes = new Map();
      const choices = [{ id: '-10', name: '特别关注' }, ...customGroups()];
      for (const { id, name } of choices) {
        const num = people.filter(p => memberships(p).includes(id)).length;
        const input = checkbox(name, id);
        const mixed = num > 0 && num < people.length;
        input.indeterminate = mixed;
        input.checked = num === people.length;
        const desc = el('small', '', mixed ? '部分已选' : '');
        input.onchange = () => {
          if (mixed && changes.get(id) === false) {
            input.indeterminate = true;
            input.checked = false;
            changes.delete(id);
            desc.textContent = '部分已选';
          } else {
            changes.set(id, input.checked);
            desc.textContent = input.checked ? '加入' : '移出';
          }
        };
        box.append(el('label', 'choice', input, clipped(name), desc));
      }
      const summary = people.length === 1 ? profile(people[0]) : el('p', '', '已选 ' + people.length + ' 位 UP 主。部分选中的分组保持各自原状。');
      const body = el('div', 'stack', summary, box);
      showDialog(people.length === 1 ? '调整分组' : '批量调整分组', body, {
        submit: '保存分组', onSubmit: async () => {
          const jobs = planGroups(people, changes);
          if (!jobs.length) throw new Error('分组没有变化。');
          await processJobs(jobs, '调整分组', async ({ person, previous, next }) => {
            if (!state.demo) await api.setGroups(state.account.id, person.id, next, previous);
            updateGroupCounts(previous, next);
            person.special = next.includes('-10');
            person.groups = next.filter(id => id !== '-10');
            state.selected.delete(person.id);
          });
        },
      });
    }
    function openCleanup() {
      if (state.locked) return;
      const account = state.account;
      const picked = new Set(state.selected);
      const checked = new Set(picked);
      const skip = { ...cleanupDefaults };
      const today = new Date();
      const pageSize = 20;
      let range = picked.size ? 'picked' : 'page';
      let months = 0;
      let inactive = 0;
      let paused = false;
      let failure = '';
      let page = 1;
      let scroll = 0;

      function field(name, label, value, options) {
        const select = el('select');
        select.id = 'cleanup-' + name;
        select.setAttribute('aria-label', label);
        for (const [key, text] of options) {
          const option = el('option', '', text);
          option.value = key;
          select.append(option);
        }
        select.value = value;
        return select;
      }

      function open() {
        if (!panelVisible || state.account !== account || state.locked) return;
        const incomplete = state.cache && (!$('#coverage').hidden || state.results.length < state.resultCount);
        const options = [['page', '本页 ' + state.visible.length + ' 位']];
        if (picked.size) options.unshift(['picked', '已勾选 ' + picked.size + ' 位']);
        const scope = state.query.trim() ? '全部搜索结果' : $('#title').textContent;
        const count = $('#coverage').hidden ? ' ' + state.resultCount + ' 位' : '';
        if (incomplete || state.resultCount > state.visible.length || range === 'list') {
          options.push(['list', scope + count]);
        }
        const area = field('range', '清理范围', range, options);
        const age = field('age', '关注时长', months, [
          [0, '不限'], [3, '满 3 个月'], [6, '满半年'], [12, '满 1 年'], [24, '满 2 年'], [36, '满 3 年'],
        ]);
        const activity = field('inactive', '最后投稿', inactive, [
          [0, '不限'], [3, '3 个月未更新'], [6, '半年未更新'], [12, '1 年未更新'], [24, '2 年未更新'], [36, '3 年未更新'],
        ]);
        const fields = el('div', 'cleanup-fields', el('label', '', '清理范围', area),
          el('label', '', '关注时长', age), el('label', '', '最后投稿', activity));
        const omit = el('div', 'cleanup-skip', el('span', '', '跳过'));
        for (const [key, name] of [['special', '特别关注'], ['mutual', '互相关注'], ['noted', '有备注'], ['grouped', '已分组']]) {
          const input = checkbox('跳过' + name, key);
          input.checked = skip[key];
          input.onchange = () => { skip[key] = input.checked; filter(true); };
          omit.append(el('label', '', input, name));
        }
        const all = checkbox('全选符合条件的 UP 主', 'all');
        const total = el('span');
        const prev = glyphButton('cleanup-prev', '上一批', 'left');
        const next = glyphButton('cleanup-next', '下一批', 'right');
        const position = el('span');
        const pager = el('div', 'cleanup-pager', prev, position, next);
        const dateLabel = el('span', 'cleanup-date-label');
        const header = el('div', 'cleanup-head', el('label', '', all, total), pager, dateLabel);
        const status = el('span');
        status.setAttribute('role', 'status');
        const toggle = button('toggle-scan', '', '', 'link');
        const progress = el('progress');
        progress.setAttribute('aria-label', '查询最后投稿时间');
        const scanNote = el('div', 'cleanup-scan', status, toggle, progress);
        const rows = el('div', 'cleanup-rows');
        const body = el('div', 'cleanup', fields, omit, scanNote, header, rows);
        const selected = el('span', 'cleanup-count');
        selected.setAttribute('role', 'status');
        let candidates = [];
        let eligible = [];
        let shown = [];
        const footer = showDialog('批量清理', body, {
          submit: '核对名单', onSubmit: () => {
            const list = candidates.filter(person => checked.has(person.id));
            if (!list.length || postScan || state.account !== account) return;
            scroll = rows.scrollTop;
            confirmRemoval(list, open, inactive ? lastPosts : null);
          },
        });
        footer.prepend(selected);
        const submit = footer.querySelector('[data-action=confirm]');

        function update() {
          const count = candidates.filter(person => checked.has(person.id)).length;
          all.disabled = !!postScan || !candidates.length;
          all.checked = count > 0 && count === candidates.length;
          all.indeterminate = count > 0 && !all.checked;
          submit.disabled = !!postScan || !count;
          selected.replaceChildren('已选 ', el('strong', '', String(count)), ' 位');
        }
        function draw(progressOnly = false) {
          const pages = Math.max(1, Math.ceil(candidates.length / pageSize));
          page = Math.max(1, Math.min(page, pages));
          pager.hidden = pages <= 1;
          prev.disabled = page === 1;
          next.disabled = page === pages;
          position.textContent = page + ' / ' + pages;
          const visible = candidates.slice((page - 1) * pageSize, page * pageSize);
          // A long lookup should not recreate twenty avatars on each response
          // when only the counts or another page of results have changed.
          if (progressOnly && visible.length === shown.length && visible.every((p, i) => p === shown[i])) {
            update();
            return;
          }
          shown = visible;
          rows.replaceChildren();
          for (const person of visible) {
            const input = checkbox('选择 ' + person.name, person.id);
            input.checked = checked.has(person.id);
            input.disabled = !!postScan;
            input.onchange = () => {
              if (input.checked) checked.add(person.id);
              else checked.delete(person.id);
              update();
            };
            const groups = groupNames(person, state.groups).join(' / ') || '未分组';
            const date = dateText(inactive ? lastPosts.get(person.id) : person.mtime);
            const time = el('time', '', date);
            time.title = dateLabel.textContent + ' ' + date;
            time.setAttribute('aria-label', time.title);
            rows.append(el('label', 'cleanup-row', input, profile(person, true),
              clipped(groups, 'cleanup-group'), time));
          }
          if (!candidates.length) {
            const empty = postScan ? '正在查询最后投稿时间…' : inactive && paused ?
              '已查到的 UP 主中没有匹配项' : '没有符合条件的 UP 主，试试调整筛选条件。';
            rows.append(el('p', 'cleanup-empty', empty));
          }
          rows.scrollTop = scroll;
          update();
        }

        function refresh(keepScroll = false) {
          if (keepScroll) scroll = rows.scrollTop;
          dateLabel.textContent = inactive ? '最后投稿' : '关注日期';
          scanNote.hidden = !inactive || !eligible.length;
          if (!scanNote.hidden) {
            const done = eligible.filter(p => lastPosts.has(p.id));
            const empty = done.filter(p => lastPosts.get(p.id) === null).length;
            const unknown = done.filter(p => lastPosts.get(p.id) === undefined).length;
            const summary = ['已查 ' + done.length + ' / ' + eligible.length + ' 位'];
            if (empty) summary.push(empty + ' 位暂无公开视频');
            if (unknown) summary.push(unknown + ' 位日期未知');
            if (failure && done.length < eligible.length) summary.push(failure);
            status.textContent = summary.join(' · ');
            progress.max = eligible.length;
            progress.value = done.length;
            toggle.hidden = progress.hidden = !postScan && done.length === eligible.length;
            toggle.textContent = postScan ? '暂停查询' : '继续查询';
          }
          candidates = byLastPost(eligible, lastPosts, inactive, today);
          // Pending rows are not selectable. Preserve existing picks only while
          // their dates are being checked, then intersect with the actual result.
          if (checked.size) {
            const ids = new Set(candidates.map(person => person.id));
            if (postScan) for (const p of eligible) if (!lastPosts.has(p.id)) ids.add(p.id);
            for (const id of checked) if (!ids.has(id)) checked.delete(id);
          }
          total.textContent = '全选符合条件的 ' + candidates.length + ' 位';
          draw(keepScroll && !!postScan);
        }

        async function scan(ids) {
          cancelPrefetch();
          const job = new AbortController();
          postScan = job;
          const active = () => postScan === job && state.account === account && panelVisible && dialog.open && body.isConnected;
          refresh();
          try {
            await api.readLatestPosts(account.id, ids, {
              signal: job.signal,
              onResult(id, date) {
                if (!active()) return job.abort();
                lastPosts.set(id, date);
                refresh(true);
              },
            });
          } catch (error) {
            if (!active()) return;
            if ([-101, 'ACCOUNT_CHANGED'].includes(error.code)) return expireSession();
            paused = true;
            failure = error.message;
          } finally {
            if (postScan === job) {
              const visible = active();
              postScan = null;
              if (visible) refresh(true);
            }
          }
        }

        function filter(reset) {
          cancelPostScan();
          if (reset) { page = 1; scroll = 0; }
          const people = range === 'page' ? state.visible :
            range === 'picked' ? state.results.filter(person => picked.has(person.id)) : state.results;
          eligible = cleanupCandidates(people, { skip, months, notes: state.notes, today });
          if (inactive && state.demo) {
            for (const person of eligible) lastPosts.set(person.id, person.lastPost);
          }
          if (inactive && !paused) {
            const missing = eligible.filter(person => !lastPosts.has(person.id)).map(person => person.id);
            if (missing.length) return scan(missing);
          }
          refresh();
        }
        area.onchange = async () => {
          const value = area.value;
          cancelPostScan();
          if (value === 'list' && incomplete) {
            if (!await readAll('正在读取' + scope)) return;
            range = value;
            page = 1;
            scroll = 0;
            open();
            return;
          }
          range = value;
          filter(true);
        };
        age.onchange = () => { months = Number(age.value); filter(true); };
        activity.onchange = () => {
          inactive = Number(activity.value);
          if (!inactive) { paused = false; failure = ''; }
          if (inactive && postScan) {
            page = 1;
            scroll = 0;
            refresh();
          } else filter(true);
        };
        toggle.onclick = () => {
          paused = !!postScan;
          failure = '';
          scroll = rows.scrollTop;
          filter(false);
        };
        all.onchange = () => {
          checked.clear();
          if (all.checked) for (const person of candidates) checked.add(person.id);
          for (const input of rows.querySelectorAll('input')) input.checked = all.checked;
          update();
        };
        prev.onclick = () => { page--; scroll = 0; draw(); };
        next.onclick = () => { page++; scroll = 0; draw(); };
        filter(false);
      }
      open();
    }

    function confirmRemoval(people, onBack, posts) {
      const many = people.length > 1;
      const list = el('div', 'review');
      for (const p of people) {
        const flags = [p.mutual && '互关', p.special && '特别关注'].filter(Boolean).join(' · ');
        const detail = el('small', '', 'UID ' + p.id);
        if (posts) detail.append(el('span', 'review-date', '最后投稿 ' + dateText(posts.get(p.id))));
        list.append(el('div', 'review-item', clipped(p.name), flags ? el('span', 'relationship', flags) : null, detail));
      }
      const body = el('div', 'stack', el('p', '', '将从「' + state.account.name + '」的关注列表中移除以下 UP 主。'), list);
      const ack = checkbox('已核对名单', 'checked');
      if (many) body.append(el('label', 'ack', ack, '已核对名单，确认取消关注这 ' + people.length + ' 位 UP 主'));
      const footer = showDialog('取消关注 ' + people.length + ' 位 UP 主？', body, {
        submit: '确认取消关注', danger: true, cancel: '返回', onSubmit: async () => {
          if (many && !ack.checked) return;
          await processJobs(people, '取消关注', async p => {
            if (!state.demo) await api.unfollow(state.account.id, p.id);
            updateGroupCounts(memberships(p), []);
            state.cache?.remove(p.id);
            state.items = state.items.filter(other => p.id !== other.id);
            state.selected.delete(p.id);
          });
        },
      });
      if (onBack) footer.querySelector('[data-action=cancel]').onclick = onBack;
      if (many) {
        const confirm = $('#modal [data-action="confirm"]');
        confirm.disabled = true;
        ack.onchange = () => { confirm.disabled = !ack.checked; };
      }
    }
    async function processJobs(jobs, action, perform) {
      if (disposed || !panelVisible || !dialog.open || writing || state.locked || !jobs.length) return;
      cancelPrefetch();
      writing = true;
      stopRequested = sessionChanged = false;
      const progress = el('progress');
      progress.max = jobs.length;
      const status = el('p');
      const body = el('div', 'stack', status, progress);
      const footer = showDialog('正在' + action, body, { busy: true });
      if (jobs.length > 1) {
        const stop = button('stop', '停止剩余操作');
        stop.onclick = () => {
          stopRequested = true;
          stop.disabled = true;
          stop.textContent = '正在停止…';
        };
        footer.append(stop);
      }
      const { count, error } = await runQueue(jobs, perform, {
        stop: () => stopRequested,
        delay: state.demo ? 150 : 1500,
        onStep: (job, i) => {
          status.textContent = (i + 1) + ' / ' + jobs.length + '　' + (job.person || job).name;
          progress.value = i;
        },
      });
      writing = false;
      dialog.close();
      const result = action + '已完成 ' + count + ' / ' + jobs.length + ' 项';
      if (sessionChanged || [-101, 'ACCOUNT_CHANGED'].includes(error?.code)) {
        sessionChanged = false;
        clearSession();
        welcome('登录状态已变化', result + '，请重新同步核对结果。');
        return;
      }
      if (error) {
        state.locked = true;
        state.warning = result + '，剩余操作已停止。' + error.message + ' 请重新同步后核对结果。';
        pane.scrollTo(0, 0);
      } else {
        toast(count === jobs.length ? (action === '创建分组' ? '分组已创建' : result) : '已停止，' + result);
      }
      render();
      // Refill only the affected slice after a confirmed change. A failed queue
      // must not trigger more requests, even when earlier jobs have succeeded.
      const source = sourceFor(state);
      if (!error && count && source && (action === '取消关注' || (action === '调整分组' && source.tagId !== '-20'))) {
        await changeView({ page: state.page });
      }
    }
    function chooseExport(people, selected) {
      if (!people.length) return;
      const total = selected ? people.length : state.resultCount;
      const scope = selected ? '勾选的 ' : $('#coverage').hidden ? '当前列表中的 ' : '已匹配的 ';
      const hint = '导出' + scope + total + ' 位 UP 主。';
      const body = el('div', 'stack', el('p', 'hint', hint));
      for (const [name, description, save] of [
        ['csv', 'CSV 表格', exportCsv], ['json', 'JSON 数据', exportJson],
      ]) {
        const btn = button('export-' + name, description, name, 'choice export-option');
        btn.append(icon('download'));
        btn.onclick = async () => {
          if (!await validateSession()) return;
          if (total > people.length) {
            if (!await readAll('正在准备导出')) return;
            people = state.results;
            if (people.length !== total) return toast('关注人数有变化，请重新导出。');
          }
          const data = save(people, state.groups, state.notes);
          const type = name === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
          const url = URL.createObjectURL(new Blob([data], { type }));
          const link = el('a');
          link.href = url;
          link.download = (state.demo ? '演示-' : '') + 'B站关注-' + dateText(Date.now() / 1000) + '.' + name;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
          dialog.close();
        };
        body.append(btn);
      }
      showDialog('导出关注', body);
    }
    function help() {
      const body = el('div', 'help');
      for (const [title, text] of [
        ['如何同步关注？', '点击关注页右下角的「关注管理器」，也可以从油猴菜单选择「打开关注管理器」。点击「同步关注」刷新列表。'],
        ['如何整理分组？', '点击「我的分组」右侧的加号创建分组。点击 UP 主右侧的「…」，选择「调整分组」即可设置分组和特别关注。批量编辑时，横线代表部分已选。'],
        ['如何批量操作？', '表头勾选当前页，底部可全选筛选结果。翻页保留选择，更改搜索或分类会清空选择。'],
        ['如何批量清理？', '选好范围和关注时长，可按「最后投稿」筛出长期未更新的 UP 主。以空间的最新公开视频为准，没有可核实日期的账号会跳过。勾选后点击「核对名单」，可以返回调整。'],
        ['如何使用演示？', '在登录页点击「体验演示版」。'],
      ]) body.append(el('h3', '', title), el('p', 'hint', text));
      if (state.account && !state.demo) {
        const remove = button('clear-notes', '清空全部备注', '', 'link');
        remove.onclick = () => {
          const owner = state.account.id;
          showDialog('清空全部备注？', el('p', '', '将删除「' + state.account.name + '」的所有备注，包括已取消关注的 UP 主。此操作无法撤销。'), {
            danger: true, submit: '全部清空', onSubmit: async () => {
              if (!await validateSession()) return;
              await storage.remove(noteKey(owner));
              if (state.account?.id !== owner) return;
              state.notes = {};
              dialog.close();
              render();
              toast('备注已清空');
            },
          });
        };
        body.append(remove);
      }
      showDialog('使用帮助', body);
    }
    function updateSelection(people, checked) {
      for (const p of people) {
        if (checked) state.selected.add(p.id);
        else state.selected.delete(p.id);
      }
      drawSelection();
    }

    function positionRowMenu(menu) {
      const rect = menu.previousElementSibling.getBoundingClientRect();
      if (menu.matches(':popover-open') && (rect.bottom <= 0 || rect.top >= innerHeight)) {
        menu.hidePopover();
        return;
      }
      const below = innerHeight - rect.bottom;
      const above = below < 158 && rect.top > below;
      menu.style.maxHeight = Math.max(48, (above ? rect.top : below) - 10) + 'px';
      menu.style.right = Math.max(10, innerWidth - rect.right) + 'px';
      menu.style.top = above ? 'auto' : rect.bottom + 4 + 'px';
      menu.style.bottom = above ? innerHeight - rect.top + 4 + 'px' : 'auto';
    }
    function repositionOpenMenu() {
      const menu = $('.row-menu:popover-open');
      if (menu) positionRowMenu(menu);
    }
    pane.addEventListener('scroll', repositionOpenMenu, { passive: true });
    pane.addEventListener('click', event => {
      if (!event.isTrusted) return;
      const btn = event.target.closest('button[data-action]');
      if (!panelVisible || !btn || btn.disabled || writing) return;
      const action = btn.dataset.action;
      if (action === 'close-panel') return closePanel();
      if (action === 'page' && requestedPage === Number(btn.dataset.page)) return;
      if (reading && !dialog.open) {
        cancelRead();
        restoreControls();
      }
      if (action === 'more') return;
      if (btn.closest('.row-menu')) {
        const trigger = btn.closest('.row-actions').querySelector('[data-action="more"]');
        btn.closest('.row-menu').hidePopover();
        trigger.focus({ preventScroll: true });
      }
      if (action === 'help') return help();
      if (action === 'demo') return openManager(demoData(), true);
      if (action === 'cancel-sync') return syncing?.abort();
      if (action === 'sync') {
        if (state.demo) {
          clearSession();
          return welcome('整理你的 B 站关注', extension ? '登录 B 站后，点击「重新同步」加载你的关注。' : '请先登录 B 站。');
        }
        if (extension) return sync();
      }
      if (!state.account || syncing || dialog.open) return;
      const id = btn.closest('.row')?.dataset.id;
      const people = state.results.filter(p => id ? p.id === id : state.selected.has(p.id));
      switch (action) {
        case 'open-nav': $('#manager').classList.add('open'); break;
        case 'close-nav': $('#manager').classList.remove('open'); break;
        case 'scope': case 'all':
          $('#manager').classList.remove('open');
          changeView({ scope: btn.dataset.scope || 'all', query: '' }, true);
          break;
        case 'reset-search':
          $('#query').focus();
          changeView({ query: '' }, true);
          break;
        case 'cards': case 'list': state.cards = action === 'cards'; drawRows(); break;
        case 'page': changeView({ page: Number(btn.dataset.page) }); break;
        case 'read-all': readAll(btn.textContent); break;
        case 'select-all': selectAll(); break;
        case 'cleanup': openCleanup(); break;
        case 'clear': state.selected.clear(); drawSelection(); break;
        case 'new-group': $('#manager').classList.remove('open'); newGroup(); break;
        case 'edit-groups': if (people.length) editGroups(people); break;
        case 'note': if (id && people.length) editNote(people[0]); break;
        case 'unfollow': if (people.length) confirmRemoval(people); break;
        case 'export': chooseExport(state.results, false); break;
        case 'export-selected': chooseExport(people, true); break;
      }
    });
    $('#query').oninput = e => changeView({ query: e.target.value }, true);
    $('#sort').onchange = e => changeView({ sort: e.target.value });
    $('#size').onchange = e => changeView({ size: Number(e.target.value) });
    $('#page-check').onchange = e => updateSelection(state.visible, e.target.checked);
    $('#rows').onchange = e => updateSelection([{ id: e.target.value }], e.target.checked);
    pane.addEventListener('keydown', event => {
      if (!event.isTrusted || !panelVisible) return;
      event.stopPropagation();
      if (dialog.open) {
        if (event.key === 'Enter' && event.target.matches('input[type="text"]') && !event.isComposing) {
          event.preventDefault();
          $('#modal [data-action="confirm"]')?.focus();
        }
        return;
      }
      if (event.key === 'Escape' && !event.isComposing) {
        if ($('.row-menu:popover-open') || (event.target === $('#query') && $('#query').value)) return;
        if ($('#manager').classList.contains('open')) {
          event.preventDefault();
          $('#manager').classList.remove('open');
        } else if (embedded) {
          event.preventDefault();
          closePanel();
        }
        return;
      }
      if (!state.account || syncing) return;
      if (event.key === '/' && !event.target.matches('input,textarea,select') && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        $('#query').focus();
      }
    });

    for (const placeholder of pane.querySelectorAll('i[data-icon]')) {
      placeholder.replaceWith(icon(placeholder.dataset.icon));
    }
    for (const header of ['.welcome-head', '#toolbar']) {
      $(header + ' .actions').append(glyphButton('close-panel', '关闭关注管理器', 'close'));
    }
    const events = { signal: lifecycle.signal };
    const check = () => {
      if (panelVisible && !document.hidden && state.account && !state.demo) validateSession();
    };
    window.addEventListener('focus', check, events);
    document.addEventListener('visibilitychange', onVisibilityChange, events);
    window.addEventListener('resize', repositionOpenMenu, events);
    window.addEventListener('beforeunload', event => {
      if (writing && !state.demo) { event.preventDefault(); event.returnValue = true; }
    }, events);
    const checkTimer = setInterval(check, 10000);
    function closePanel() {
      if (disposed || !panelVisible || writing || dialog.open) return;
      cancelPrefetch();
      cancelRead();
      restoreControls();
      panelVisible = false;
      $('.row-menu:popover-open')?.hidePopover();
      $('#manager').classList.remove('open');
      state.selected.clear();
      if (syncing || !state.account) {
        syncing?.abort();
        dismiss(false);
      } else {
        drawSelection();
        dismiss(true);
      }
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      panelVisible = false;
      stopRequested = true;
      cancelPrefetch();
      cancelRead();
      syncing?.abort();
      lifecycle.abort();
      clearInterval(checkTimer);
      if (dialog.open) dialog.close();
      view.remove();
    }
    async function show() {
      if (disposed || panelVisible) return;
      panelVisible = true;
      if (!state.account) {
        sync();
      } else {
        pane.inert = true;
        try { if (await validateSession()) queueNextPage(); } finally { pane.inert = false; }
      }
      if (panelVisible) {
        const header = $('#welcome').hidden ? '#toolbar' : '.welcome-head';
        $(header + ' [data-action="close-panel"]')?.focus({ preventScroll: true });
      }
    }
    return { show, closePanel, dispose };
  }

  function mount(owner) {
    const host = document.createElement('div');
    host.id = id;
    host.dataset.version = '1.7.2';
    const root = host.attachShadow({ mode: 'closed' });
    root.adoptedStyleSheets = [style(shellStyles)];
    const open = document.createElement('button');
    open.className = 'launcher';
    open.type = 'button';
    open.title = '打开关注管理器（油猴）';
    open.setAttribute('aria-label', '打开关注管理器');
    open.setAttribute('aria-haspopup', 'dialog');
    open.setAttribute('aria-expanded', 'false');
    const logo = document.createElement('img');
    logo.alt = '';
    logo.src = images['bilibili-tv.ico'];
    const label = document.createElement('span');
    label.textContent = '关注管理器';
    open.append(logo, label);
    const panel = document.createElement('dialog');
    panel.setAttribute('aria-label', 'B站关注管理器');
    const lock = style(':root { overflow: hidden !important; scrollbar-gutter: auto !important; }');
    let manager;
    function dismiss(keep) {
      if (panel.open) panel.close();
      if (document.adoptedStyleSheets.includes(lock)) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== lock);
      }
      open.setAttribute('aria-expanded', 'false');
      if (host.isConnected) open.focus({ preventScroll: true });
      if (!keep) {
        manager?.dispose();
        manager = null;
        panel.replaceChildren();
      }
    }
    function show() {
      if (panel.open || !host.isConnected || owner !== pathOwner()) return;
      if (!document.adoptedStyleSheets.includes(lock)) document.adoptedStyleSheets.push(lock);
      open.setAttribute('aria-expanded', 'true');
      panel.showModal();
      try {
        if (!manager) {
          const view = document.createElement('div');
          view.className = 'view';
          panel.append(view);
          manager = createManager(view, dismiss);
        }
        manager.show().catch(failed);
      } catch (error) { failed(error); }
    }
    function failed(error) {
      console.warn('B站关注管理器未能打开', error?.name);
      manager?.dispose();
      manager = null;
      const box = document.createElement('div');
      box.className = 'pending';
      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '关闭';
      close.onclick = () => dismiss(false);
      box.append('无法打开管理器，请刷新关注页后再试。', close);
      panel.replaceChildren(box);
    }
    function close() { if (manager) manager.closePanel(); else dismiss(false); }
    open.addEventListener('click', event => { if (event.isTrusted) show(); });
    panel.addEventListener('cancel', event => { event.preventDefault(); close(); });
    panel.addEventListener('click', event => { if (event.target === panel) close(); });
    root.append(open, panel);
    document.body.append(host);
    const command = typeof GM_registerMenuCommand === 'function'
      ? GM_registerMenuCommand('打开关注管理器', show) : undefined;
    function dispose() {
      if (command !== undefined && typeof GM_unregisterMenuCommand === 'function') {
        GM_unregisterMenuCommand(command);
      }
      host.remove();
      dismiss(false);
    }
    return { host, owner, dispose };
  }

  // Bilibili switches between the profile, fans and follows without reloading.
  // The cheap fallback also repairs a removed host or a replaced document body.
  let active;
  function update() {
    const owner = pathOwner();
    if (active && (owner !== active.owner || !active.host.isConnected ||
        active.host.parentNode !== document.body)) {
      // A cloned body keeps the empty host element but loses its closed shadow tree.
      const clone = document.getElementById(id);
      if (clone && clone !== active.host && clone.parentNode === document.body &&
          clone.dataset.version === active.host.dataset.version && !clone.childNodes.length) {
        clone.remove();
      }
      active.dispose();
      active = null;
    }
    if (!owner || !document.body) return;
    if (!active) {
      const existing = document.getElementById(id);
      if (existing) return;
      active = mount(owner);
    }
    // Leave an existing independent extension untouched if both are present.
    active.host.toggleAttribute('data-offset', !!document.getElementById('bili-follow-launcher'));
  }
  window.navigation?.addEventListener('currententrychange', update);
  window.addEventListener('popstate', update);
  window.addEventListener('pageshow', update);
  window.addEventListener('focus', update);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  setInterval(() => { if (!document.hidden) update(); }, 1000);
  update();
})();

/* BiliFollow | Copyright (C) 2026 Songbreezegit
SPDX-License-Identifier: GPL-3.0-only
Source: https://github.com/Songbreezegit/BiliFollow
Bilibili marks belong to their respective owners.

                    GNU GENERAL PUBLIC LICENSE
                       Version 3, 29 June 2007

 Copyright (C) 2007 Free Software Foundation, Inc. <https://fsf.org/>
 Everyone is permitted to copy and distribute verbatim copies
 of this license document, but changing it is not allowed.

                            Preamble

  The GNU General Public License is a free, copyleft license for
software and other kinds of works.

  The licenses for most software and other practical works are designed
to take away your freedom to share and change the works.  By contrast,
the GNU General Public License is intended to guarantee your freedom to
share and change all versions of a program--to make sure it remains free
software for all its users.  We, the Free Software Foundation, use the
GNU General Public License for most of our software; it applies also to
any other work released this way by its authors.  You can apply it to
your programs, too.

  When we speak of free software, we are referring to freedom, not
price.  Our General Public Licenses are designed to make sure that you
have the freedom to distribute copies of free software (and charge for
them if you wish), that you receive source code or can get it if you
want it, that you can change the software or use pieces of it in new
free programs, and that you know you can do these things.

  To protect your rights, we need to prevent others from denying you
these rights or asking you to surrender the rights.  Therefore, you have
certain responsibilities if you distribute copies of the software, or if
you modify it: responsibilities to respect the freedom of others.

  For example, if you distribute copies of such a program, whether
gratis or for a fee, you must pass on to the recipients the same
freedoms that you received.  You must make sure that they, too, receive
or can get the source code.  And you must show them these terms so they
know their rights.

  Developers that use the GNU GPL protect your rights with two steps:
(1) assert copyright on the software, and (2) offer you this License
giving you legal permission to copy, distribute and/or modify it.

  For the developers' and authors' protection, the GPL clearly explains
that there is no warranty for this free software.  For both users' and
authors' sake, the GPL requires that modified versions be marked as
changed, so that their problems will not be attributed erroneously to
authors of previous versions.

  Some devices are designed to deny users access to install or run
modified versions of the software inside them, although the manufacturer
can do so.  This is fundamentally incompatible with the aim of
protecting users' freedom to change the software.  The systematic
pattern of such abuse occurs in the area of products for individuals to
use, which is precisely where it is most unacceptable.  Therefore, we
have designed this version of the GPL to prohibit the practice for those
products.  If such problems arise substantially in other domains, we
stand ready to extend this provision to those domains in future versions
of the GPL, as needed to protect the freedom of users.

  Finally, every program is threatened constantly by software patents.
States should not allow patents to restrict development and use of
software on general-purpose computers, but in those that do, we wish to
avoid the special danger that patents applied to a free program could
make it effectively proprietary.  To prevent this, the GPL assures that
patents cannot be used to render the program non-free.

  The precise terms and conditions for copying, distribution and
modification follow.

                       TERMS AND CONDITIONS

  0. Definitions.

  "This License" refers to version 3 of the GNU General Public License.

  "Copyright" also means copyright-like laws that apply to other kinds of
works, such as semiconductor masks.

  "The Program" refers to any copyrightable work licensed under this
License.  Each licensee is addressed as "you".  "Licensees" and
"recipients" may be individuals or organizations.

  To "modify" a work means to copy from or adapt all or part of the work
in a fashion requiring copyright permission, other than the making of an
exact copy.  The resulting work is called a "modified version" of the
earlier work or a work "based on" the earlier work.

  A "covered work" means either the unmodified Program or a work based
on the Program.

  To "propagate" a work means to do anything with it that, without
permission, would make you directly or secondarily liable for
infringement under applicable copyright law, except executing it on a
computer or modifying a private copy.  Propagation includes copying,
distribution (with or without modification), making available to the
public, and in some countries other activities as well.

  To "convey" a work means any kind of propagation that enables other
parties to make or receive copies.  Mere interaction with a user through
a computer network, with no transfer of a copy, is not conveying.

  An interactive user interface displays "Appropriate Legal Notices"
to the extent that it includes a convenient and prominently visible
feature that (1) displays an appropriate copyright notice, and (2)
tells the user that there is no warranty for the work (except to the
extent that warranties are provided), that licensees may convey the
work under this License, and how to view a copy of this License.  If
the interface presents a list of user commands or options, such as a
menu, a prominent item in the list meets this criterion.

  1. Source Code.

  The "source code" for a work means the preferred form of the work
for making modifications to it.  "Object code" means any non-source
form of a work.

  A "Standard Interface" means an interface that either is an official
standard defined by a recognized standards body, or, in the case of
interfaces specified for a particular programming language, one that
is widely used among developers working in that language.

  The "System Libraries" of an executable work include anything, other
than the work as a whole, that (a) is included in the normal form of
packaging a Major Component, but which is not part of that Major
Component, and (b) serves only to enable use of the work with that
Major Component, or to implement a Standard Interface for which an
implementation is available to the public in source code form.  A
"Major Component", in this context, means a major essential component
(kernel, window system, and so on) of the specific operating system
(if any) on which the executable work runs, or a compiler used to
produce the work, or an object code interpreter used to run it.

  The "Corresponding Source" for a work in object code form means all
the source code needed to generate, install, and (for an executable
work) run the object code and to modify the work, including scripts to
control those activities.  However, it does not include the work's
System Libraries, or general-purpose tools or generally available free
programs which are used unmodified in performing those activities but
which are not part of the work.  For example, Corresponding Source
includes interface definition files associated with source files for
the work, and the source code for shared libraries and dynamically
linked subprograms that the work is specifically designed to require,
such as by intimate data communication or control flow between those
subprograms and other parts of the work.

  The Corresponding Source need not include anything that users
can regenerate automatically from other parts of the Corresponding
Source.

  The Corresponding Source for a work in source code form is that
same work.

  2. Basic Permissions.

  All rights granted under this License are granted for the term of
copyright on the Program, and are irrevocable provided the stated
conditions are met.  This License explicitly affirms your unlimited
permission to run the unmodified Program.  The output from running a
covered work is covered by this License only if the output, given its
content, constitutes a covered work.  This License acknowledges your
rights of fair use or other equivalent, as provided by copyright law.

  You may make, run and propagate covered works that you do not
convey, without conditions so long as your license otherwise remains
in force.  You may convey covered works to others for the sole purpose
of having them make modifications exclusively for you, or provide you
with facilities for running those works, provided that you comply with
the terms of this License in conveying all material for which you do
not control copyright.  Those thus making or running the covered works
for you must do so exclusively on your behalf, under your direction
and control, on terms that prohibit them from making any copies of
your copyrighted material outside their relationship with you.

  Conveying under any other circumstances is permitted solely under
the conditions stated below.  Sublicensing is not allowed; section 10
makes it unnecessary.

  3. Protecting Users' Legal Rights From Anti-Circumvention Law.

  No covered work shall be deemed part of an effective technological
measure under any applicable law fulfilling obligations under article
11 of the WIPO copyright treaty adopted on 20 December 1996, or
similar laws prohibiting or restricting circumvention of such
measures.

  When you convey a covered work, you waive any legal power to forbid
circumvention of technological measures to the extent such circumvention
is effected by exercising rights under this License with respect to
the covered work, and you disclaim any intention to limit operation or
modification of the work as a means of enforcing, against the work's
users, your or third parties' legal rights to forbid circumvention of
technological measures.

  4. Conveying Verbatim Copies.

  You may convey verbatim copies of the Program's source code as you
receive it, in any medium, provided that you conspicuously and
appropriately publish on each copy an appropriate copyright notice;
keep intact all notices stating that this License and any
non-permissive terms added in accord with section 7 apply to the code;
keep intact all notices of the absence of any warranty; and give all
recipients a copy of this License along with the Program.

  You may charge any price or no price for each copy that you convey,
and you may offer support or warranty protection for a fee.

  5. Conveying Modified Source Versions.

  You may convey a work based on the Program, or the modifications to
produce it from the Program, in the form of source code under the
terms of section 4, provided that you also meet all of these conditions:

    a) The work must carry prominent notices stating that you modified
    it, and giving a relevant date.

    b) The work must carry prominent notices stating that it is
    released under this License and any conditions added under section
    7.  This requirement modifies the requirement in section 4 to
    "keep intact all notices".

    c) You must license the entire work, as a whole, under this
    License to anyone who comes into possession of a copy.  This
    License will therefore apply, along with any applicable section 7
    additional terms, to the whole of the work, and all its parts,
    regardless of how they are packaged.  This License gives no
    permission to license the work in any other way, but it does not
    invalidate such permission if you have separately received it.

    d) If the work has interactive user interfaces, each must display
    Appropriate Legal Notices; however, if the Program has interactive
    interfaces that do not display Appropriate Legal Notices, your
    work need not make them do so.

  A compilation of a covered work with other separate and independent
works, which are not by their nature extensions of the covered work,
and which are not combined with it such as to form a larger program,
in or on a volume of a storage or distribution medium, is called an
"aggregate" if the compilation and its resulting copyright are not
used to limit the access or legal rights of the compilation's users
beyond what the individual works permit.  Inclusion of a covered work
in an aggregate does not cause this License to apply to the other
parts of the aggregate.

  6. Conveying Non-Source Forms.

  You may convey a covered work in object code form under the terms
of sections 4 and 5, provided that you also convey the
machine-readable Corresponding Source under the terms of this License,
in one of these ways:

    a) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by the
    Corresponding Source fixed on a durable physical medium
    customarily used for software interchange.

    b) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by a
    written offer, valid for at least three years and valid for as
    long as you offer spare parts or customer support for that product
    model, to give anyone who possesses the object code either (1) a
    copy of the Corresponding Source for all the software in the
    product that is covered by this License, on a durable physical
    medium customarily used for software interchange, for a price no
    more than your reasonable cost of physically performing this
    conveying of source, or (2) access to copy the
    Corresponding Source from a network server at no charge.

    c) Convey individual copies of the object code with a copy of the
    written offer to provide the Corresponding Source.  This
    alternative is allowed only occasionally and noncommercially, and
    only if you received the object code with such an offer, in accord
    with subsection 6b.

    d) Convey the object code by offering access from a designated
    place (gratis or for a charge), and offer equivalent access to the
    Corresponding Source in the same way through the same place at no
    further charge.  You need not require recipients to copy the
    Corresponding Source along with the object code.  If the place to
    copy the object code is a network server, the Corresponding Source
    may be on a different server (operated by you or a third party)
    that supports equivalent copying facilities, provided you maintain
    clear directions next to the object code saying where to find the
    Corresponding Source.  Regardless of what server hosts the
    Corresponding Source, you remain obligated to ensure that it is
    available for as long as needed to satisfy these requirements.

    e) Convey the object code using peer-to-peer transmission, provided
    you inform other peers where the object code and Corresponding
    Source of the work are being offered to the general public at no
    charge under subsection 6d.

  A separable portion of the object code, whose source code is excluded
from the Corresponding Source as a System Library, need not be
included in conveying the object code work.

  A "User Product" is either (1) a "consumer product", which means any
tangible personal property which is normally used for personal, family,
or household purposes, or (2) anything designed or sold for incorporation
into a dwelling.  In determining whether a product is a consumer product,
doubtful cases shall be resolved in favor of coverage.  For a particular
product received by a particular user, "normally used" refers to a
typical or common use of that class of product, regardless of the status
of the particular user or of the way in which the particular user
actually uses, or expects or is expected to use, the product.  A product
is a consumer product regardless of whether the product has substantial
commercial, industrial or non-consumer uses, unless such uses represent
the only significant mode of use of the product.

  "Installation Information" for a User Product means any methods,
procedures, authorization keys, or other information required to install
and execute modified versions of a covered work in that User Product from
a modified version of its Corresponding Source.  The information must
suffice to ensure that the continued functioning of the modified object
code is in no case prevented or interfered with solely because
modification has been made.

  If you convey an object code work under this section in, or with, or
specifically for use in, a User Product, and the conveying occurs as
part of a transaction in which the right of possession and use of the
User Product is transferred to the recipient in perpetuity or for a
fixed term (regardless of how the transaction is characterized), the
Corresponding Source conveyed under this section must be accompanied
by the Installation Information.  But this requirement does not apply
if neither you nor any third party retains the ability to install
modified object code on the User Product (for example, the work has
been installed in ROM).

  The requirement to provide Installation Information does not include a
requirement to continue to provide support service, warranty, or updates
for a work that has been modified or installed by the recipient, or for
the User Product in which it has been modified or installed.  Access to a
network may be denied when the modification itself materially and
adversely affects the operation of the network or violates the rules and
protocols for communication across the network.

  Corresponding Source conveyed, and Installation Information provided,
in accord with this section must be in a format that is publicly
documented (and with an implementation available to the public in
source code form), and must require no special password or key for
unpacking, reading or copying.

  7. Additional Terms.

  "Additional permissions" are terms that supplement the terms of this
License by making exceptions from one or more of its conditions.
Additional permissions that are applicable to the entire Program shall
be treated as though they were included in this License, to the extent
that they are valid under applicable law.  If additional permissions
apply only to part of the Program, that part may be used separately
under those permissions, but the entire Program remains governed by
this License without regard to the additional permissions.

  When you convey a copy of a covered work, you may at your option
remove any additional permissions from that copy, or from any part of
it.  (Additional permissions may be written to require their own
removal in certain cases when you modify the work.)  You may place
additional permissions on material, added by you to a covered work,
for which you have or can give appropriate copyright permission.

  Notwithstanding any other provision of this License, for material you
add to a covered work, you may (if authorized by the copyright holders of
that material) supplement the terms of this License with terms:

    a) Disclaiming warranty or limiting liability differently from the
    terms of sections 15 and 16 of this License; or

    b) Requiring preservation of specified reasonable legal notices or
    author attributions in that material or in the Appropriate Legal
    Notices displayed by works containing it; or

    c) Prohibiting misrepresentation of the origin of that material, or
    requiring that modified versions of such material be marked in
    reasonable ways as different from the original version; or

    d) Limiting the use for publicity purposes of names of licensors or
    authors of the material; or

    e) Declining to grant rights under trademark law for use of some
    trade names, trademarks, or service marks; or

    f) Requiring indemnification of licensors and authors of that
    material by anyone who conveys the material (or modified versions of
    it) with contractual assumptions of liability to the recipient, for
    any liability that these contractual assumptions directly impose on
    those licensors and authors.

  All other non-permissive additional terms are considered "further
restrictions" within the meaning of section 10.  If the Program as you
received it, or any part of it, contains a notice stating that it is
governed by this License along with a term that is a further
restriction, you may remove that term.  If a license document contains
a further restriction but permits relicensing or conveying under this
License, you may add to a covered work material governed by the terms
of that license document, provided that the further restriction does
not survive such relicensing or conveying.

  If you add terms to a covered work in accord with this section, you
must place, in the relevant source files, a statement of the
additional terms that apply to those files, or a notice indicating
where to find the applicable terms.

  Additional terms, permissive or non-permissive, may be stated in the
form of a separately written license, or stated as exceptions;
the above requirements apply either way.

  8. Termination.

  You may not propagate or modify a covered work except as expressly
provided under this License.  Any attempt otherwise to propagate or
modify it is void, and will automatically terminate your rights under
this License (including any patent licenses granted under the third
paragraph of section 11).

  However, if you cease all violation of this License, then your
license from a particular copyright holder is reinstated (a)
provisionally, unless and until the copyright holder explicitly and
finally terminates your license, and (b) permanently, if the copyright
holder fails to notify you of the violation by some reasonable means
prior to 60 days after the cessation.

  Moreover, your license from a particular copyright holder is
reinstated permanently if the copyright holder notifies you of the
violation by some reasonable means, this is the first time you have
received notice of violation of this License (for any work) from that
copyright holder, and you cure the violation prior to 30 days after
your receipt of the notice.

  Termination of your rights under this section does not terminate the
licenses of parties who have received copies or rights from you under
this License.  If your rights have been terminated and not permanently
reinstated, you do not qualify to receive new licenses for the same
material under section 10.

  9. Acceptance Not Required for Having Copies.

  You are not required to accept this License in order to receive or
run a copy of the Program.  Ancillary propagation of a covered work
occurring solely as a consequence of using peer-to-peer transmission
to receive a copy likewise does not require acceptance.  However,
nothing other than this License grants you permission to propagate or
modify any covered work.  These actions infringe copyright if you do
not accept this License.  Therefore, by modifying or propagating a
covered work, you indicate your acceptance of this License to do so.

  10. Automatic Licensing of Downstream Recipients.

  Each time you convey a covered work, the recipient automatically
receives a license from the original licensors, to run, modify and
propagate that work, subject to this License.  You are not responsible
for enforcing compliance by third parties with this License.

  An "entity transaction" is a transaction transferring control of an
organization, or substantially all assets of one, or subdividing an
organization, or merging organizations.  If propagation of a covered
work results from an entity transaction, each party to that
transaction who receives a copy of the work also receives whatever
licenses to the work the party's predecessor in interest had or could
give under the previous paragraph, plus a right to possession of the
Corresponding Source of the work from the predecessor in interest, if
the predecessor has it or can get it with reasonable efforts.

  You may not impose any further restrictions on the exercise of the
rights granted or affirmed under this License.  For example, you may
not impose a license fee, royalty, or other charge for exercise of
rights granted under this License, and you may not initiate litigation
(including a cross-claim or counterclaim in a lawsuit) alleging that
any patent claim is infringed by making, using, selling, offering for
sale, or importing the Program or any portion of it.

  11. Patents.

  A "contributor" is a copyright holder who authorizes use under this
License of the Program or a work on which the Program is based.  The
work thus licensed is called the contributor's "contributor version".

  A contributor's "essential patent claims" are all patent claims
owned or controlled by the contributor, whether already acquired or
hereafter acquired, that would be infringed by some manner, permitted
by this License, of making, using, or selling its contributor version,
but do not include claims that would be infringed only as a
consequence of further modification of the contributor version.  For
purposes of this definition, "control" includes the right to grant
patent sublicenses in a manner consistent with the requirements of
this License.

  Each contributor grants you a non-exclusive, worldwide, royalty-free
patent license under the contributor's essential patent claims, to
make, use, sell, offer for sale, import and otherwise run, modify and
propagate the contents of its contributor version.

  In the following three paragraphs, a "patent license" is any express
agreement or commitment, however denominated, not to enforce a patent
(such as an express permission to practice a patent or covenant not to
sue for patent infringement).  To "grant" such a patent license to a
party means to make such an agreement or commitment not to enforce a
patent against the party.

  If you convey a covered work, knowingly relying on a patent license,
and the Corresponding Source of the work is not available for anyone
to copy, free of charge and under the terms of this License, through a
publicly available network server or other readily accessible means,
then you must either (1) cause the Corresponding Source to be so
available, or (2) arrange to deprive yourself of the benefit of the
patent license for this particular work, or (3) arrange, in a manner
consistent with the requirements of this License, to extend the patent
license to downstream recipients.  "Knowingly relying" means you have
actual knowledge that, but for the patent license, your conveying the
covered work in a country, or your recipient's use of the covered work
in a country, would infringe one or more identifiable patents in that
country that you have reason to believe are valid.

  If, pursuant to or in connection with a single transaction or
arrangement, you convey, or propagate by procuring conveyance of, a
covered work, and grant a patent license to some of the parties
receiving the covered work authorizing them to use, propagate, modify
or convey a specific copy of the covered work, then the patent license
you grant is automatically extended to all recipients of the covered
work and works based on it.

  A patent license is "discriminatory" if it does not include within
the scope of its coverage, prohibits the exercise of, or is
conditioned on the non-exercise of one or more of the rights that are
specifically granted under this License.  You may not convey a covered
work if you are a party to an arrangement with a third party that is
in the business of distributing software, under which you make payment
to the third party based on the extent of your activity of conveying
the work, and under which the third party grants, to any of the
parties who would receive the covered work from you, a discriminatory
patent license (a) in connection with copies of the covered work
conveyed by you (or copies made from those copies), or (b) primarily
for and in connection with specific products or compilations that
contain the covered work, unless you entered into that arrangement,
or that patent license was granted, prior to 28 March 2007.

  Nothing in this License shall be construed as excluding or limiting
any implied license or other defenses to infringement that may
otherwise be available to you under applicable patent law.

  12. No Surrender of Others' Freedom.

  If conditions are imposed on you (whether by court order, agreement or
otherwise) that contradict the conditions of this License, they do not
excuse you from the conditions of this License.  If you cannot convey a
covered work so as to satisfy simultaneously your obligations under this
License and any other pertinent obligations, then as a consequence you may
not convey it at all.  For example, if you agree to terms that obligate you
to collect a royalty for further conveying from those to whom you convey
the Program, the only way you could satisfy both those terms and this
License would be to refrain entirely from conveying the Program.

  13. Use with the GNU Affero General Public License.

  Notwithstanding any other provision of this License, you have
permission to link or combine any covered work with a work licensed
under version 3 of the GNU Affero General Public License into a single
combined work, and to convey the resulting work.  The terms of this
License will continue to apply to the part which is the covered work,
but the special requirements of the GNU Affero General Public License,
section 13, concerning interaction through a network will apply to the
combination as such.

  14. Revised Versions of this License.

  The Free Software Foundation may publish revised and/or new versions of
the GNU General Public License from time to time.  Such new versions will
be similar in spirit to the present version, but may differ in detail to
address new problems or concerns.

  Each version is given a distinguishing version number.  If the
Program specifies that a certain numbered version of the GNU General
Public License "or any later version" applies to it, you have the
option of following the terms and conditions either of that numbered
version or of any later version published by the Free Software
Foundation.  If the Program does not specify a version number of the
GNU General Public License, you may choose any version ever published
by the Free Software Foundation.

  If the Program specifies that a proxy can decide which future
versions of the GNU General Public License can be used, that proxy's
public statement of acceptance of a version permanently authorizes you
to choose that version for the Program.

  Later license versions may give you additional or different
permissions.  However, no additional obligations are imposed on any
author or copyright holder as a result of your choosing to follow a
later version.

  15. Disclaimer of Warranty.

  THERE IS NO WARRANTY FOR THE PROGRAM, TO THE EXTENT PERMITTED BY
APPLICABLE LAW.  EXCEPT WHEN OTHERWISE STATED IN WRITING THE COPYRIGHT
HOLDERS AND/OR OTHER PARTIES PROVIDE THE PROGRAM "AS IS" WITHOUT WARRANTY
OF ANY KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE.  THE ENTIRE RISK AS TO THE QUALITY AND PERFORMANCE OF THE PROGRAM
IS WITH YOU.  SHOULD THE PROGRAM PROVE DEFECTIVE, YOU ASSUME THE COST OF
ALL NECESSARY SERVICING, REPAIR OR CORRECTION.

  16. Limitation of Liability.

  IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN WRITING
WILL ANY COPYRIGHT HOLDER, OR ANY OTHER PARTY WHO MODIFIES AND/OR CONVEYS
THE PROGRAM AS PERMITTED ABOVE, BE LIABLE TO YOU FOR DAMAGES, INCLUDING ANY
GENERAL, SPECIAL, INCIDENTAL OR CONSEQUENTIAL DAMAGES ARISING OUT OF THE
USE OR INABILITY TO USE THE PROGRAM (INCLUDING BUT NOT LIMITED TO LOSS OF
DATA OR DATA BEING RENDERED INACCURATE OR LOSSES SUSTAINED BY YOU OR THIRD
PARTIES OR A FAILURE OF THE PROGRAM TO OPERATE WITH ANY OTHER PROGRAMS),
EVEN IF SUCH HOLDER OR OTHER PARTY HAS BEEN ADVISED OF THE POSSIBILITY OF
SUCH DAMAGES.

  17. Interpretation of Sections 15 and 16.

  If the disclaimer of warranty and limitation of liability provided
above cannot be given local legal effect according to their terms,
reviewing courts shall apply local law that most closely approximates
an absolute waiver of all civil liability in connection with the
Program, unless a warranty or assumption of liability accompanies a
copy of the Program in return for a fee.

                     END OF TERMS AND CONDITIONS

            How to Apply These Terms to Your New Programs

  If you develop a new program, and you want it to be of the greatest
possible use to the public, the best way to achieve this is to make it
free software which everyone can redistribute and change under these terms.

  To do so, attach the following notices to the program.  It is safest
to attach them to the start of each source file to most effectively
state the exclusion of warranty; and each file should have at least
the "copyright" line and a pointer to where the full notice is found.

    <one line to give the program's name and a brief idea of what it does.>
    Copyright (C) <year>  <name of author>

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see <https://www.gnu.org/licenses/>.

Also add information on how to contact you by electronic and paper mail.

  If the program does terminal interaction, make it output a short
notice like this when it starts in an interactive mode:

    <program>  Copyright (C) <year>  <name of author>
    This program comes with ABSOLUTELY NO WARRANTY; for details type `show w'.
    This is free software, and you are welcome to redistribute it
    under certain conditions; type `show c' for details.

The hypothetical commands `show w' and `show c' should show the appropriate
parts of the General Public License.  Of course, your program's commands
might be different; for a GUI interface, you would use an "about box".

  You should also get your employer (if you work as a programmer) or school,
if any, to sign a "copyright disclaimer" for the program, if necessary.
For more information on this, and how to apply and follow the GNU GPL, see
<https://www.gnu.org/licenses/>.

  The GNU General Public License does not permit incorporating your program
into proprietary programs.  If your program is a subroutine library, you
may consider it more useful to permit linking proprietary applications with
the library.  If this is what you want to do, use the GNU Lesser General
Public License instead of this License.  But first, please read
<https://www.gnu.org/licenses/why-not-lgpl.html>.
*/
