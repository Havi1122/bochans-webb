# exportera.py: linjemodellen ("Informative Drawings", sk_model.pth) som ONNX, så att samma fil kan köras här och i webbläsaren.
#   python3 brand/flygkarta/exportera.py <sk_model.pth> <linje.onnx>
import torch, torch.nn as nn, numpy as np, sys, os
norm = nn.InstanceNorm2d
class Res(nn.Module):
    def __init__(self, n):
        super().__init__()
        self.conv_block = nn.Sequential(nn.ReflectionPad2d(1), nn.Conv2d(n, n, 3), norm(n), nn.ReLU(inplace=True), nn.ReflectionPad2d(1), nn.Conv2d(n, n, 3), norm(n))
    def forward(self, x): return x + self.conv_block(x)
class Generator(nn.Module):
    def __init__(self, cin=3, cout=1, blocks=3):
        super().__init__()
        self.model0 = nn.Sequential(nn.ReflectionPad2d(3), nn.Conv2d(cin, 64, 7), norm(64), nn.ReLU(inplace=True))
        m1, i, o = [], 64, 128
        for _ in range(2):
            m1 += [nn.Conv2d(i, o, 3, stride=2, padding=1), norm(o), nn.ReLU(inplace=True)]; i, o = o, o * 2
        self.model1 = nn.Sequential(*m1)
        self.model2 = nn.Sequential(*[Res(i) for _ in range(blocks)])
        m3, o = [], i // 2
        for _ in range(2):
            m3 += [nn.ConvTranspose2d(i, o, 3, stride=2, padding=1, output_padding=1), norm(o), nn.ReLU(inplace=True)]; i, o = o, o // 2
        self.model3 = nn.Sequential(*m3)
        self.model4 = nn.Sequential(nn.ReflectionPad2d(3), nn.Conv2d(64, cout, 7), nn.Sigmoid())
    def forward(self, x): return self.model4(self.model3(self.model2(self.model1(self.model0(x)))))
net = Generator(); net.load_state_dict(torch.load(sys.argv[1], map_location="cpu", weights_only=True)); net.eval()
print("parametrar:", sum(p.numel() for p in net.parameters()))
x = torch.rand(1, 3, 256, 256)
ut = sys.argv[2]
# Exportören vill lägga till onnxscript-funktioner via paketet onnx, som inte finns här. Modellen har inga sådana, så steget hoppas över.
from torch.onnx._internal.torchscript_exporter import onnx_proto_utils
onnx_proto_utils._add_onnxscript_fn = lambda proto, opsets: proto
torch.onnx.export(net, x, ut, input_names=["bild"], output_names=["linjer"], dynamic_axes={"bild": {0: "n", 2: "h", 3: "w"}, "linjer": {0: "n", 2: "h", 3: "w"}}, opset_version=17, dynamo=False)
print("skrev", ut, os.path.getsize(ut) // 1024, "kB")
import onnxruntime as ort
s = ort.InferenceSession(ut, providers=["CPUExecutionProvider"])
for hw in ((256, 256), (512, 768)):
    x = torch.rand(1, 3, *hw)
    with torch.no_grad(): a = net(x).numpy()
    b = s.run(None, {"bild": x.numpy()})[0]
    print(hw, "största skillnad torch/onnx:", float(np.abs(a - b).max()))
import time
x = np.random.rand(1, 3, 1024, 1024).astype(np.float32); t = time.time(); s.run(None, {"bild": x}); print("1024x1024 på", os.cpu_count(), "kärnor:", round(time.time() - t, 1), "s")
