# Domain Docs

스킬이 코드를 살펴볼 때 도메인 문서를 읽는 방법입니다. 구성은 single-context입니다.

## 살펴보기 전에 읽을 것

- 루트의 `GLOSSARY.md`
- `docs/adr/` 중 작업 영역과 관련된 ADR

파일이 없으면 그대로 진행합니다. 없다고 알리거나 미리 만들자고 하지 않습니다. 용어나 결정이 실제로 정해질 때 `/domain-modeling`이 만듭니다.

## 용어

- 이슈 제목, 설계 제안, 테스트 이름에는 `GLOSSARY.md`의 용어를 씁니다.
- 필요한 용어가 없으면 지어낸 말인지 다시 확인하고, 실제 빈칸이면 `/domain-modeling`용으로 적어 둡니다.

## ADR 충돌

결과가 기존 ADR과 어긋나면 어느 ADR과 왜 다시 볼 만한지 먼저 밝힙니다.

## 출처

- `setup-matt-pocock-skills`의 `domain.md` 양식 (mattpocock/skills)
