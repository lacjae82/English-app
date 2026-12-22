# AI 영어 튜터 (초2·초3 1개월) — GitHub 자동 APK 빌드 패키지

이 폴더를 GitHub에 올리기만 하면 **GitHub Actions가 자동으로 안드로이드 `.apk` 설치 파일을 빌드**해 줍니다.
별도의 Android Studio 설치나 코딩이 전혀 필요 없습니다.

---

## 1. GitHub에 올려서 APK 자동 빌드하기 (약 3분 소요)

1. **GitHub** (https://github.com) 에 로그인한 뒤 오른쪽 위 **`+` → `New repository`**를 클릭합니다.
2. 저장소 이름(예: `ai-english-tutor`)을 입력하고 **`Create repository`**를 누릅니다.
   - *Private(비공개)* 또는 *Public(공개)* 모두 무료로 APK 빌드가 가능합니다.
3. 생성된 화면에서 **`uploading an existing file`** 링크를 클릭합니다.
4. 압축을 푼 폴더 안의 **모든 파일과 폴더**(`.github`, `scripts`, `www`, `package.json`, `capacitor.config.json`, `README.md`)를 한 번에 드래그해서 올린 뒤 **`Commit changes`**를 누릅니다.
   - ⚠️ **주의**: `.github` 폴더가 숨김 파일로 보이지 않을 수 있습니다!
     - **Windows**: 파일 탐색기 상단 `보기 → 표시 → 숨긴 항목` 체크
     - **Mac**: Finder에서 `Cmd + Shift + .` (마침표) 키를 누르면 `.github` 폴더가 보입니다.
5. 상단 **`Actions`** 탭을 클릭하면 **`Build Android APK`** 작업이 자동으로 실행 중입니다 (약 2~3분 소요).
6. 초록색 체크(✅)가 뜨면 해당 항목을 클릭하고, 화면 아래 **Artifacts**에서 **`AI_English_Tutor_Tablet_APK`**를 클릭해 내려받습니다.
7. 내려받은 압축 파일을 풀면 바로 설치 가능한 **`AI_English_Tutor_Tablet.apk`** 파일이 들어 있습니다!

---

## 2. 자녀보호기능(Family Link) 태블릿에 설치하기

1. **부모님 스마트폰**에서 **Family Link 앱** 실행 → 아이 선택 → **기기** → 태블릿 선택 → **「알 수 없는 출처의 앱」 허용** 켜기
2. `AI_English_Tutor_Tablet.apk` 파일을 아이 태블릿으로 옮겨 터치하여 설치합니다.
3. 설치가 완료되면 부모님 스마트폰에서 **「알 수 없는 출처의 앱」을 다시 끄기**로 돌려놓으시면 안전합니다.
4. 앱을 실행한 뒤 우측 상단 **`⚙️ API·선생님 설정`**에서 Gemini API 키와 아이 이름을 입력하면 바로 대화식 수업이 시작됩니다.
