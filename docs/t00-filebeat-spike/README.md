# T00: Filebeat on GKE Autopilot — approval proposal

**CORRECTED LOCAL PROPOSAL — pending the parent's runtime decision.** Two earlier executions of the original harness cleaned up their own objects but failed its readiness guard. This corrected manifest and block have not been executed against the cluster. Before another execution, review the exact manifest hash and the entire block, including server admission, creation, observations and cleanup. The execution guard remains disabled; it is not an authorization grant.

## Decision this spike supports

Determine whether Autopilot admits this bounded Filebeat DaemonSet and whether it actually reads an existing YoUSAC container log. A genuine Autopilot policy rejection is also useful evidence. Authentication, transport, image, missing-node and runtime errors are **inconclusive**, not policy rejection or read proof. T00 remains pending until real evidence is reviewed; T16/T17 depend on that result.

The proposal creates and retires **only** `ConfigMap/t00-filebeat-20261023-a7f4` and `DaemonSet/t00-filebeat-20261023-a7f4` in `yousac`. It does not deploy or modify applications, namespaces, tags, secrets, RBAC or the database. Actual execution is **not mutation-free**. The server dry-run contacts admission but persists neither object.

| Bound | Proposed value |
| --- | --- |
| Target | `proyecto-2-sa`, `yousac-gke`, `us-central1`, context `gke_proyecto-2-sa_us-central1_yousac-gke` |
| Existing node only | `gk3-yousac-gke-pool-1-1b1d9c1c-q7vw` via required node-name affinity; at most one current-node pod |
| Temporary request | 100m CPU, 128Mi RAM, 128Mi ephemeral storage |
| Container limit | 200m CPU, 256Mi RAM, 256Mi ephemeral storage |
| Writable storage | Registry `emptyDir` 64Mi; `/tmp` `emptyDir` 32Mi; no persistent volume |
| Host access | Exactly `/var/log`, read-only, so container-log symlinks resolve into pod logs |
| Identity | UID/GID 0 for root-owned files; **root is not privileged**; no capabilities, privilege escalation or host namespaces |
| API access | No service-account token, Kubernetes metadata processor, RBAC objects, service or ports |
| Input | Only `/var/log/containers/identity-service-*_yousac_*.log`; excludes the spike itself; one harvester; 16KiB message cap |
| Output | Console only; SHA-256 fingerprint of `message`, followed by a field allowlist; no Elasticsearch/Logstash |

Autopilot may adjust resources or reject the workload. The runbook reports the admitted pod resources rather than assuming this request is the final allocation. A disappeared target node or desired pod count zero does not establish policy rejection. Do not retarget or retry mutations without another reviewed proposal.

## Corrected harness failure

The original manifest used `OnDelete`, but the runbook called `kubectl rollout status daemonset`. The [kubectl v0.34.1 implementation](https://raw.githubusercontent.com/kubernetes/kubectl/v0.34.1/pkg/polymorphichelpers/rollout_status.go) rejects a DaemonSet strategy other than `RollingUpdate`. This was our harness defect, not an Autopilot policy rejection. The original harness captured but did not print the rollout result, so its exact runtime error was hidden behind the generic readiness failure.

Previously collected events for retry pod `rs88h` showed Scheduled at 02:30:41, Pulling at 02:30:43, Pulled at 02:30:57 (14.926 seconds), and Created/Started/Killing at 02:30:58. Both original attempts exited 1 and cleaned their own ConfigMap/DaemonSet; those observations do not prove a Filebeat read or a policy rejection. The corrected manifest uses `RollingUpdate`, `maxUnavailable: 1` and `maxSurge: 0`. The corrected harness prints the rollout exit code and progress/error lines before evaluating readiness.

The original global 20-second request timeout could also undercut the intended 120-second rollout wait; that is a potential limit, not a proven cause of the prior failure. Only rollout now overrides the request timeout to 150 seconds. Ordinary calls and cleanup retain the default 20 seconds and their documented limits.

## Image, configuration and privacy

The official registry confirms the available multi-architecture tag [`docker.elastic.co/beats/filebeat:8.19.18`](https://www.docker.elastic.co/r/beats/filebeat:8.19.18). This is a pinned, verified available 8.x tag, **not a claim that it is the latest patch**. No image was pulled or run during preparation.

Configuration follows the exact 8.19 documentation for [filestream/container parsing and symlinks](https://www.elastic.co/guide/en/beats/filebeat/8.19/filebeat-input-filestream.html), [fingerprinting](https://www.elastic.co/guide/en/beats/filebeat/8.19/fingerprint.html), [field inclusion](https://www.elastic.co/guide/en/beats/filebeat/8.19/include-fields.html), [console output](https://www.elastic.co/guide/en/beats/filebeat/8.19/console-output.html) and [logging](https://www.elastic.co/guide/en/beats/filebeat/8.19/configuration-logging.html).

The fingerprint processor hashes the message using its documented field-name/value framing; it is not a bare `sha256(rawBytes)` checksum. No application JSON decoder is enabled. `include_fields` retains reserved fields such as `@metadata` and `type` if present, so the runbook additionally parses captured spike logs **in memory** and prints only a validated timestamp, identity-service path and 64-character hash. It never prints raw log lines, parsing errors, messages, emails, headers or tokens. Internal Filebeat warnings are not read proof and are not displayed by the log step. Hashes are pseudonymous evidence, not a guarantee against guessing low-entropy messages; keep the small evidence sample private.

## Exact PowerShell proposal

After explicit approval, open a **new** `powershell.exe -NoLogo -NoProfile` process and run the entire block, not isolated mutation lines. Its environment changes are process-local. It does not switch the default kubeconfig, account, context or project. Every kubectl call receives the dedicated kubeconfig and exact context/namespace through the wrapper. The default request timeout is 20 seconds; rollout alone uses 150 seconds around its 120-second overall wait. The wrapper replaces, rather than duplicates, the timeout flag. No gcloud invocation is needed.

Review the SHA-256 below against the local file before approval. A changed manifest invalidates approval; changing `$Approved` is only an execution guard, never a substitute for user authorization.

```powershell
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$Approved = $false # Set true ONLY after separate approval of this full block and hash.
if (-not $Approved) { throw 'Pending explicit approval; no cluster command was run.' }

$SdkBin = 'C:\Users\wilar\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin'
$env:CLOUDSDK_CORE_ACCOUNT = 'wilard.lz14@gmail.com'
$env:PATH = "$SdkBin;$env:PATH"
$Kubectl = (Get-Command kubectl.exe -ErrorAction Stop).Source
$Common = @(
    '--kubeconfig=C:\Users\wilar\AppData\Local\Temp\yousac-t00-22f9c612c56944e6ad6071282df7103f.yaml',
    '--context=gke_proyecto-2-sa_us-central1_yousac-gke',
    '--namespace=yousac',
    '--request-timeout=20s'
)
$Name = 't00-filebeat-20261023-a7f4'
$Selector = "app.kubernetes.io/instance=$Name"
$Node = 'gk3-yousac-gke-pool-1-1b1d9c1c-q7vw'
$Manifest = 'C:\Users\wilar\Documents\GitHub\SA_PROYECTO_G2\docs\t00-filebeat-spike\spike.yaml'
$ManifestSha256 = '35FB1BDE6C816861C530AF43031BD3DB56B1E52D1D0D808173A58C21D5CB36FF'
$Created = @{}
$Failure = $null
$CleanupFailures = @()

function Assert-ManifestHash {
    if ((Get-FileHash -LiteralPath $Manifest -Algorithm SHA256).Hash -ne $ManifestSha256) {
        throw 'Manifest changed: stop and request approval of the new bytes.'
    }
}

function Invoke-SpikeKubectl {
    param([string[]]$Arguments, [ValidateRange(1, 150)][int]$RequestTimeout = 20)
    $CallCommon = @($Common | Where-Object { $_ -notlike '--request-timeout=*' })
    $CallCommon += "--request-timeout=${RequestTimeout}s"
    # Capture native stderr too; never automatically print captured pod logs.
    $SavedPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $Lines = @(& $Kubectl @CallCommon @Arguments 2>&1)
        $Code = $LASTEXITCODE
        [pscustomobject]@{ Code = $Code; Lines = $Lines }
    } finally { $ErrorActionPreference = $SavedPreference }
}

function Assert-Absent {
    param([string]$Kind)
    $Result = Invoke-SpikeKubectl -Arguments @('get', $Kind, $Name, '--ignore-not-found=true', '-o=json')
    if ($Result.Code -ne 0) { throw "Cannot establish absence of $Kind; permission/transport error is not NotFound." }
    if (($Result.Lines -join '').Trim()) { throw "Name collision or unexpected output for $Kind/$Name; do not create or delete it." }
}

function Get-Owned {
    param([string]$Kind, [string]$Uid)
    $Result = Invoke-SpikeKubectl -Arguments @('get', $Kind, $Name, '-o=json')
    if ($Result.Code -ne 0) { throw "Cannot read back owned $Kind; stop rather than adopt another object." }
    $Object = ($Result.Lines -join "`n") | ConvertFrom-Json
    if ($Object.metadata.uid -ne $Uid -or $Object.metadata.labels.'app.kubernetes.io/instance' -ne $Name) {
        throw "UID/instance mismatch for $Kind/$Name; never delete a replacement."
    }
    return $Object
}

function Remove-Owned {
    param([string]$Kind, [string]$Uid)
    # An empty successful named GET confirms NotFound; a nonzero exit never does.
    $Before = Invoke-SpikeKubectl -Arguments @('get', $Kind, $Name, '--ignore-not-found=true', '-o=json')
    if ($Before.Code -ne 0) { throw "Cleanup cannot establish state of $Kind." }
    if (-not ($Before.Lines -join '').Trim()) { return }
    $Object = ($Before.Lines -join "`n") | ConvertFrom-Json
    if ($Object.metadata.uid -ne $Uid -or $Object.metadata.labels.'app.kubernetes.io/instance' -ne $Name) {
        throw "Cleanup refused: $Kind UID/instance no longer matches the captured creation."
    }
    $DeleteArgs = @('delete', $Kind, $Name, '--wait=true')
    if ($Kind -eq 'daemonset') { $DeleteArgs += @('--cascade=foreground', '--timeout=60s') }
    else { $DeleteArgs += '--timeout=20s' }
    $Deleted = Invoke-SpikeKubectl -Arguments $DeleteArgs
    if ($Deleted.Code -ne 0) { throw "Cleanup $Kind returned exit $($Deleted.Code); no blind retry." }
    Assert-Absent -Kind $Kind
    Write-Host "Confirmed absent: $Kind/$Name"
}

try {
    Assert-ManifestHash
    Assert-Absent -Kind 'configmap'
    Assert-Absent -Kind 'daemonset'

    # Admission only: no persistent ConfigMap or DaemonSet yet.
    $Admission = Invoke-SpikeKubectl -Arguments @('create', '--dry-run=server', '-f', $Manifest, '-o=name')
    if ($Admission.Code -ne 0) {
        $Admission.Lines | ForEach-Object { Write-Host ([string]$_) }
        throw 'Server dry-run failed. Preserve its real error; classify policy vs inconclusive before any creation.'
    }

    Assert-ManifestHash
    Assert-Absent -Kind 'configmap'
    Assert-Absent -Kind 'daemonset'
    # Print a UID-bearing receipt for each successful object, including partial success.
    $ReceiptFormat = '-o=go-template={{.kind}}:{{.metadata.name}}:{{.metadata.uid}}{{println}}'
    $Create = Invoke-SpikeKubectl -Arguments @('create', '-f', $Manifest, $ReceiptFormat)
    foreach ($Line in $Create.Lines) {
        if ([string]$Line -match ('^(ConfigMap|DaemonSet):' + [regex]::Escape($Name) + ':([0-9a-f-]{36})$')) {
            $Kind = if ($Matches[1] -eq 'ConfigMap') { 'configmap' } else { 'daemonset' }
            $Created[$Kind] = $Matches[2]
        }
    }
    foreach ($Kind in @('configmap', 'daemonset')) {
        if ($Created.ContainsKey($Kind)) { $null = Get-Owned -Kind $Kind -Uid $Created[$Kind] }
    }
    if ($Create.Code -ne 0) {
        $Create.Lines | ForEach-Object { Write-Host ([string]$_) }
        throw 'Creation failed or partially succeeded; finally cleans only UID-receipted owned objects.'
    }
    if ($Created.Count -ne 2) { throw 'Creation outcome lacks UID receipts; do not retry or adopt/delete unreceipted objects.' }

    $Rollout = Invoke-SpikeKubectl -Arguments @('rollout', 'status', "daemonset/$Name", '--timeout=120s') -RequestTimeout 150
    Write-Host "Rollout exit code: $($Rollout.Code)"
    $Rollout.Lines | ForEach-Object { Write-Host ([string]$_) } # kubectl status, never application logs.
    $DaemonSet = Get-Owned -Kind 'daemonset' -Uid $Created['daemonset']
    Write-Host "Desired=$($DaemonSet.status.desiredNumberScheduled); ready=$($DaemonSet.status.numberReady)"
    $PodsResult = Invoke-SpikeKubectl -Arguments @('get', 'pods', "--selector=$Selector", '-o=json')
    if ($PodsResult.Code -ne 0) { throw 'Cannot inspect the owned spike pod; inconclusive.' }
    $Pods = @(($PodsResult.Lines -join "`n" | ConvertFrom-Json).items)
    if ($Pods.Count -ne 1) { throw 'Expected exactly one spike pod; missing node/pod or unexpected count is inconclusive.' }
    $Pod = $Pods[0]
    $Owners = @($Pod.metadata.ownerReferences | Where-Object { $_.uid -eq $Created['daemonset'] -and $_.controller -eq $true })
    if ($Owners.Count -ne 1 -or $Pod.metadata.labels.'app.kubernetes.io/instance' -ne $Name) {
        throw 'Spike pod ownership mismatch; do not read its logs.'
    }
    $PodName = [string]$Pod.metadata.name
    $PodUid = [string]$Pod.metadata.uid
    $Container = @($Pod.spec.containers | Where-Object { $_.name -eq 'filebeat' })[0]
    [pscustomobject]@{ Pod = $PodName; Phase = $Pod.status.phase; Image = $Container.image; Resources = $Container.resources } | ConvertTo-Json -Depth 5

    # Only owned-pod events; display at most ten safe metadata projections, never event messages.
    $Events = Invoke-SpikeKubectl -Arguments @('get', 'events', "--field-selector=involvedObject.uid=$PodUid", '-o=json')
    if ($Events.Code -eq 0) {
        @((($Events.Lines -join "`n") | ConvertFrom-Json).items) |
            Select-Object -First 10 type, reason, count, firstTimestamp, lastTimestamp | Format-Table
    } else { Write-Warning 'Owned-pod event lookup unavailable; no admission conclusion follows.' }
    if ($Rollout.Code -ne 0 -or $DaemonSet.status.desiredNumberScheduled -ne 1 -or
        $DaemonSet.status.numberReady -ne 1 -or $Pod.spec.nodeName -ne $Node) {
        throw 'Rollout/readiness/node condition failed; inspect safe metadata, classify inconclusive and clean up.'
    }

    Start-Sleep -Seconds 10
    $Logs = Invoke-SpikeKubectl -Arguments @('logs', $PodName, '-c', 'filebeat', '--tail=20', '--timestamps=false')
    if ($Logs.Code -ne 0) { throw 'Spike log retrieval failed; raw captured output is deliberately not displayed.' }
    $Proof = @()
    foreach ($Line in $Logs.Lines) {
        try {
            $Event = [string]$Line | ConvertFrom-Json -ErrorAction Stop
            $Hash = [string]$Event.t00.message_hash
            $Path = [string]$Event.log.file.path
            $Timestamp = [DateTimeOffset]::Parse([string]$Event.'@timestamp')
            if ($Hash -cmatch '^[0-9a-f]{64}$' -and $Path -match '^/var/log/containers/identity-service-[^/]+_yousac_[^/]+\.log$') {
                $Proof += [pscustomobject]@{ Timestamp = $Timestamp.ToString('o'); Path = $Path; MessageHash = $Hash }
            }
        } catch { } # Never display raw lines or JSON exception text.
    }
    if ($Proof.Count -eq 0) { throw 'No validated hashed application event in the bounded sample; read proof remains inconclusive.' }
    $Proof | ConvertTo-Json -Depth 3
    Write-Host 'Hashed identity-service read evidence captured; T00 classification still requires user review.'
} catch {
    $Failure = $_.Exception.Message
} finally {
    # Always attempt cleanup of each positively captured creation, even after partial creation or failed logs.
    foreach ($Kind in @('daemonset', 'configmap')) {
        if ($Created.ContainsKey($Kind)) {
            try { Remove-Owned -Kind $Kind -Uid $Created[$Kind] }
            catch { $CleanupFailures += "$Kind cleanup unconfirmed: $($_.Exception.Message)" }
        }
    }
}
if ($Failure) { Write-Warning $Failure }
if ($CleanupFailures.Count -gt 0) { $CleanupFailures | ForEach-Object { Write-Warning $_ } }
if ($Failure -or $CleanupFailures.Count -gt 0) {
    throw 'Spike not cleanly concluded. Preserve evidence and request a decision; no automatic mutation retry.'
}
```

### Outcome and cleanup limits

- **Read proof:** at least one validated timestamp/path/hash projection from the owned Filebeat pod, desired/ready exactly one, matching target node, and cleanup confirmed.
- **Policy rejection:** retain the actual admission error identifying an Autopilot policy restriction. Do not relabel Forbidden/RBAC, timeout, connectivity, scheduling, image or Filebeat configuration failures as policy rejection. Partial creation still requires the guarded cleanup.
- **Inconclusive:** missing target node/desired zero, runtime failure, no matching event in the last 20 lines, or missing evidence. Stop; do not deploy a replacement, loosen security or change node/image automatically.
- **Cleanup:** only exact names whose creation UID was captured and whose UID plus instance label still match are eligible. DaemonSet deletion waits up to 60 seconds (foreground), ConfigMap up to 20 seconds; cleanup requests retain the default 20-second request timeout. A request timeout can precede the wait limit and leave cleanup unconfirmed. A GET-before-delete guard is not an atomic UID precondition; unexpected concurrent replacement requires human intervention.
- **Unknown mutation outcome:** if the API response/UID receipt is lost, the script cannot safely adopt or delete a possibly created object. Preserve the exact name, observed receipts and errors, report cleanup as unconfirmed and ask for a separately reviewed recovery command. No namespace deletion, selector-wide deletion, force or blind retry is authorized.

Do not commit console evidence, credentials or this documentation. Parent tracking records the reviewed outcome; this proposal does not mark T00 complete.

## Local preparation checks and remaining gaps

Local regression checks first fail against the original strategy and missing timeout override, then pass after correction. The timeout test extracts only the wrapper function from the PowerShell AST and invokes a fake command in memory; it never invokes kubectl. Additional checks parse both Kubernetes YAML documents and embedded Filebeat YAML, assert the unchanged bounded hardening/privacy/resource configuration, parse the full PowerShell block without executing it, and check whitespace/final newlines. These establish local harness behavior and structure, not cluster behavior.

No Filebeat binary/configuration runtime validation, image pull, Kubernetes discovery/dry-run, admission, scheduling, application-log read or cleanup was executed during this local correction. Prior runtime observations are recorded above, but the corrected candidate still needs an authorized runtime attempt. Full application suites are not relevant to these two proposal files.
