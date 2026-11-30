// 칸마다 하나씩 다는 센서용 micro:bit (MakeCode → JavaScript 탭에 붙여 넣기)
// 확장 프로그램에서 "sonar" 추가 · 초음파 센서 Trig=P1, Echo=P2
// ★ STALL 만 칸에 맞게 바꿔서 구워요: 남자 M1~M6, 여자 W1~W6
const STALL = "M1"
radio.setGroup(77)
radio.setTransmitPower(7)

function measure(): number {
    // cm 단위 대신 마이크로초로 재서 0.1 cm 까지 구함 (모델이 0.1 cm 데이터로 학습됨)
    const us = sonar.ping(DigitalPin.P1, DigitalPin.P2, PingUnit.MicroSeconds)
    if (us <= 0) return -1               // 반사가 안 돌아옴 = 응답 없음
    return Math.round(us / 58 * 10) / 10
}

basic.forever(function () {
    radio.sendString(STALL + "," + measure())
    led.plot(2, 2)
    basic.pause(100)
    led.unplot(2, 2)
    basic.pause(5 * 60 * 1000)           // 5분마다
})
