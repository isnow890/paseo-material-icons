<p align="center"><img src="assets/icon.png" width="88" alt=""></p>
<h1 align="center">Material Icon Theme for Paseo</h1>
<p align="center">Paseo의 <strong>파일</strong>과 <strong>Git 변경사항</strong>에서 같은 아이콘으로 파일과 폴더를 찾으세요.</p>
<p align="center"><a href="README.md">English</a> · <a href="#설치">설치</a> · <a href="#설정">설정</a> · <a href="#동작-방식">동작 방식</a></p>

> [!NOTE]
> **데스크톱과 웹에서만 사용할 수 있습니다.** Paseo iOS·Android 앱에는 아이콘 테마가 적용되지 않습니다. [모바일 지원 논의 보기](https://github.com/getpaseo/paseo/discussions/15480)

![파일 탐색기와 Git 변경사항. .gitignore는 선명하고 Git이 무시하는 node_modules와 .env는 옅게 표시됩니다.](assets/trees-ko.png)

<sub>샘플 프로젝트의 트리에 플러그인을 적용한 예시입니다. 두 화면을 비교할 수 있도록 나란히 배치했습니다.</sub>

VS Code에서 늘 쓰던 [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) 덕분에 파일과 폴더를 한눈에 구분하기 편했습니다. Paseo에서 파일을 찾을 때도, 변경사항을 검토할 때도 같은 아이콘을 보고 싶어 만들었습니다. 기존 탭과 단축키, 우클릭 메뉴는 그대로 쓰시면 됩니다.

## 설치

앱과 데몬 모두 **Paseo 0.22.3 이상**이 필요합니다. 워크스페이스가 있는 호스트에서 **설정 → 플러그인**을 켜세요. Paseo 플러그인은 사용자 권한으로 실행되므로 설치 전에 [클라이언트](client/)와 [Git 처리 코드](server/ignored.ts)를 확인하세요.

```sh
paseo plugin add git:isnow890/paseo-material-icons
```

파일이나 변경사항 탭을 열면 바로 적용됩니다. 플러그인을 끄면 원래 표시로 돌아갑니다.

## 표시 기준

| 항목 | 표시 방식 |
| --- | --- |
| `src`, `components`, `tests` | 폴더마다 모양이 다르고, 펼치면 열린 폴더로 바뀝니다. |
| `package.json`, `README.md`, `Dockerfile` | 전체 파일명을 먼저 확인합니다. |
| `button.test.ts`, `index.d.ts` | 가장 길게 일치하는 확장자를 사용합니다. |
| `node_modules/`, `.env` | Git이 무시할 때만 파일 트리에서 옅게 표시합니다. |
| `.github`, `.gitignore`, 새 파일 | 점으로 시작하거나 아직 커밋하지 않았다는 이유만으로 흐려지지 않습니다. |

Git 줄 수와 상태 표시 색상은 유지합니다. 한 줄로 합쳐진 폴더 경로는 마지막 폴더의 아이콘을 사용합니다.

## 설정

**설정 → 플러그인 → Material Icon Theme for Paseo**에서 미리 보면서 조절하거나 기본값을 복원할 수 있습니다.

| 항목 | 기본값 | 범위 |
| --- | --- | --- |
| 파일 아이콘, 폴더 아이콘, Git 변경사항, 펼침 화살표 | 켜짐 | 개별 선택 |
| 크기 | 16px | 12~24px |
| 채도 | 100% | 0~100% |

설정은 앱이나 브라우저에 저장되며, 같은 저장 공간을 쓰는 다른 창에도 반영됩니다.

## 동작 방식

화면에 표시된 이름을 플러그인에 포함된 SVG와 대조합니다. 파일 트리에서 워크스페이스 ID와 상대 경로를 읽어 해당 호스트의 Paseo 데몬에 묶어서 보냅니다. [서버](index.server.ts)는 워크스페이스 경로를 확인하고 각 폴더에서 `git check-ignore -z --stdin`을 실행합니다. Git이 무시하는 항목의 아이콘과 이름은 평소의 절반 농도로 표시합니다. 트리가 바뀔 때와 약 30초마다 다시 확인합니다.

소스 파일 내용은 전송하지 않습니다. Git은 인덱스와 설정, 무시 규칙을 읽습니다. 플러그인은 저장소 파일이나 스테이징 상태를 바꾸지 않으며 아이콘을 내려받거나 사용 기록을 수집하지 않습니다.

**제약 사항** · Paseo 0.22.3의 화면 구조와 React 행 정보에 의존하므로 앱 업데이트 후 조정이 필요할 수 있습니다. Git이나 경로 정보를 확인할 수 없으면 원래 밝기를 유지합니다. 같은 트리에 아이콘 플러그인을 두 개 이상 적용하면 충돌할 수 있습니다.

## 출처

아이콘과 매핑은 [Material Icon Theme 5.41.0](https://github.com/material-extensions/vscode-material-icon-theme)에서 가져왔습니다. © 2025 Material Extensions. [MIT 라이선스 전문](MATERIAL-LICENSE.txt)을 포함합니다. Paseo 및 Material Extensions와 독립적으로 만든 비공식 플러그인입니다.

플러그인 코드 © 2026 isnow890 · [MIT](LICENSE).
