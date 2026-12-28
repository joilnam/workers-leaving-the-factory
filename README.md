# 공장을 나서는 노동자들, 영화 속으로

1895년 뤼미에르 형제의 필름 속 거리로 걸어 들어가는 WebXR 작업입니다.

https://joilnam.github.io/workers-leaving-the-factory/

## 만든 방식

- 원본 필름의 흔들림과 깜빡임을 맞춘 뒤, 프레임마다 사람, 자전거, 말을 분리했습니다.
- 발이 땅에 닿은 위치로 거리를 추정해 필름의 픽셀을 그 거리에 세웠습니다.
- 사람이 비켜난 순간들을 모아 빈 벽과 거리를 복원했습니다.
- 중복 프레임을 빼고 사이 프레임을 만들어 초당 18장을 36장으로 늘렸습니다.
- 필름의 시야 밖은 1890년대 리옹 교외를 상상해 3D로 지은 거리입니다(`street.js`). 실제 그 거리의 복원은 아닙니다.
- 필름 화면을 벗어난 사람은 마지막 걸음을 반복하며 거리를 계속 걷습니다(`walkers.js`). 맞은편 행인도 필름 속 사람들의 모습을 다시 쓴 것으로, 실제로 찍힌 장면이 아닙니다.
- 기록에 없는 뒷모습은 흐린 옷의 명암으로만 보입니다.

`assets/film.mp4`는 위쪽이 원본 화면, 아래 왼쪽이 거리, 아래 오른쪽이 인물 윤곽입니다.

## 출처

[La Sortie de l'Usine Lumière à Lyon I, 1895](https://commons.wikimedia.org/wiki/File:La_Sortie_de_l%27Usine_Lumi%C3%A8re_%C3%A0_Lyon_I_1895.webm), Louis Lumière, Wikimedia Commons
