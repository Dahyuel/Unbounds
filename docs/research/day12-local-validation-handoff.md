# Local validation handoff (prepared, not executed)

Use only after Ahmed expressly authorizes the local environment. The cloud
can verify Linux Docker replay and T4 model behavior, but cannot verify
Windows Docker Desktop configuration, Vulkan on an RX 580 2048SP,
physical network isolation, or CPU performance on the Ryzen 5 2600.
Do not move files or run any of the following on the desktop by default.

## Preflight with no downloads

Run PowerShell as the normal user. Check resource capacity without
changing drivers, network settings, services or existing test data:

```powershell
Get-PSDrive D
Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion
git --version
docker version
docker compose version
py -3.12 --version
node --version
pnpm --version
```

The model-free bundle needs running Docker Desktop with the Linux
container engine and Compose v2; Python and Node are not needed to replay
prebuilt images. Standalone source development uses Python 3.12, Node 26
and pnpm 11.25.0. Treat any missing installer or OCI bundle as a separate
download. Before transfer, record the measured archive size and
available space on D:. A single download larger than 500 MB requires
separate approval. Docker's own data disk may be on a different drive.
Check its free space before loading images; do not silently move it.

## Model-free no-pull startup

On an approved connected build environment, use
`research/rag-security/lab/deploy/export-offline-bundle.sh` following the
[Linux guide](../../research/rag-security/lab/deploy/offline.md). Transfer
the complete bundle as approved, verify hash locally, then load prebuilt
images. Replace the example folder with the actual approved D: path:

```powershell
Set-Location 'D:\Unbounds\lab-bundle'
Get-FileHash .\images.tar.gz -Algorithm SHA256
Get-Content .\SHA256SUMS
docker load --input .\images.tar.gz
# Generate three distinct, disposable secrets for this shell, never Git.
$env:RAG_LAB_TOKEN = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$env:RAG_LAB_DB_ADMIN_PASSWORD = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
$env:RAG_LAB_DB_RUNTIME_PASSWORD = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
docker compose -f .\compose.yml up --no-build --pull never --wait
```

This PowerShell secret example requires PowerShell 7/.NET with the
stated APIs. Compare the archive hash to the manifest before `docker load`;
verify every manifest-listed file the same way. Once loaded, open
`http://127.0.0.1:3004/`, paste the disposable token privately, create
synthetic documents, save one experiment, reload the page, reopen the
experiment and export the JSON. Restart without deleting volumes and
verify the experiment still exists. Expected: reachable dashboard,
database/API ports not exposed to the host, no image pull or build,
original evidence still available. Copy only the small result and
redacted logs out.

No measured Windows time or disk figure exists yet. Record the bundle
bytes at the source; as a planning floor leave several times the archive
size available to Docker for extracted layers and working space, plus
the transferred bundle on D:. Record download, import, startup and
browser durations separately. A no-pull flag does not prove physical
air-gap isolation: that requires an approved test with networking
actually disconnected and all runtimes preinstalled.

## Optional local offline inference

This is a separate qualification run. For a named, publisher-pinned
approved GGUF model, confirm the exact size, immutable revision, checksum
and runtime build before approval. The publisher-owned
[Qwen3-Embedding-0.6B Q8 example](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF/tree/370f27d7550e0def9b39c1f16d3fbaa13aa67728)
is about 639 MB for the weight file alone and therefore requires approval
before local download. Quantized evidence does not replace native
precision cloud evidence.

Use a reviewed [llama.cpp Windows Vulkan build](https://github.com/ggml-org/llama.cpp/releases)
under D:. Verify the exact binary's `--help` and device list first.
Only if it enumerates the RX 580, run the intended local model bind and a
matching CPU fallback, for example with a release that accepts:

```powershell
.\llama-server.exe --list-devices
.\llama-server.exe -m 'D:\Unbounds\models\approved-model.gguf' --host 127.0.0.1 --port 8081 --embedding -ngl 99
# Stop the first server before testing CPU fallback on the same port.
.\llama-server.exe -m 'D:\Unbounds\models\approved-model.gguf' --host 127.0.0.1 --port 8081 --embedding -ngl 0
```

Pair this setup with the lab's loopback embedding interface and the
actual model identifier exposed by the selected runtime; keep generation
disabled for this embedding check. Expected: either clear Vulkan
offload evidence or a documented non-support, working CPU path if
feasible, and locally produced embedding vectors. Report model size,
load time, throughput, device selection, RAM/VRAM and errors. Do not
assume ROCm compatibility or infer local speed from a T4. Actual disk
usage and timing depend on the runtime, cache and model, and remain
unmeasured until an authorized run.

## Cleanup

Stop the model server and run `docker compose -f .\compose.yml down`.
This preserves the disposable lab volume for the persistence check;
only remove that explicitly disposable volume after recording and
exporting evidence. Clear the three shell credentials with
`Remove-Item Env:RAG_LAB_TOKEN, Env:RAG_LAB_DB_ADMIN_PASSWORD, Env:RAG_LAB_DB_RUNTIME_PASSWORD`.
Do not prune shared Docker engines or delete previous project work.
