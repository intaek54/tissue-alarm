// 수신 노트북에 USB로 꽂는 micro:bit (MakeCode → JavaScript 탭에 붙여 넣기)
// 센서들이 무선으로 보낸 "칸,거리" 를 그대로 한 줄씩 컴퓨터로 넘김 (115200 baud)
radio.setGroup(77)
radio.onReceivedString(function (line) {
    serial.writeLine(line)
    led.toggle(0, 0)
})
basic.showIcon(IconNames.Yes)
