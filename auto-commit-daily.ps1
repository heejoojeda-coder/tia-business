# ============================================
# AUTO COMMIT DAILY - Yulitiani Hub
# ============================================
# Project: Yulitiani Hub (POS, Finance, HRD)
# Version: 3.2 - Enhanced with Team Collaboration Features
# ============================================

# ENCODING FIX FOR POWERSHELL
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

# ============================================
# USER MANAGEMENT CONFIGURATION
# ============================================
$script:USER_DATA_DIR = ".claude-users"
$script:LAST_USER_FILE = ".claude-users\last-user.txt"
$script:CURRENT_USER = $null
$script:USERS = @{}

# KONFIGURASI
$MONITORING_INTERVAL = 60
$ENABLE_SOUND = $false
$AUTO_DEPLOY = $true

# ============================================
# PRODUCTIVITY STATS CONFIGURATION
# ============================================
$script:STATS_DIR = ".claude-stats"
$script:SESSION_STATS = @{
    commits = 0
    branchesCreated = 0
    branchesMerged = 0
    startTime = Get-Date
}

# ============================================
# TASK TEMPLATES CONFIGURATION
# ============================================
$script:TASK_TEMPLATES = @{
    'fix'      = @{ emoji = ''; name = 'Bug Fix'; color = 'Red' }
    'feature'  = @{ emoji = ''; name = 'New Feature'; color = 'Green' }
    'docs'     = @{ emoji = ''; name = 'Documentation'; color = 'Blue' }
    'style'    = @{ emoji = ''; name = 'Code Style'; color = 'Magenta' }
    'refactor' = @{ emoji = ''; name = 'Refactoring'; color = 'Yellow' }
    'perf'     = @{ emoji = ''; name = 'Performance'; color = 'Cyan' }
    'test'     = @{ emoji = ''; name = 'Testing'; color = 'DarkGreen' }
    'security' = @{ emoji = ''; name = 'Security'; color = 'DarkRed' }
    'chore'    = @{ emoji = ''; name = 'Maintenance'; color = 'Gray' }
}

# ============================================
# CO-AUTHOR CONFIGURATION
# ============================================
$script:CO_AUTHORS = @{}
$script:DEFAULT_CO_AUTHOR = $null

# Warna output
function Write-Success { param($msg) Write-Host $msg -ForegroundColor Green }
function Write-Info { param($msg) Write-Host $msg -ForegroundColor Cyan }
function Write-Warning { param($msg) Write-Host $msg -ForegroundColor Yellow }
function Write-Err { param($msg) Write-Host $msg -ForegroundColor Red }
function Write-Gray { param($msg) Write-Host $msg -ForegroundColor Gray }

# ============================================
# USER MANAGEMENT FUNCTIONS
# ============================================

function Initialize-UserManagement {
    # Create user data directory if not exists
    if (-not (Test-Path $USER_DATA_DIR)) {
        New-Item -ItemType Directory -Path $USER_DATA_DIR -Force | Out-Null
    }
}

function Get-AllUsers {
    Initialize-UserManagement

    $userFiles = Get-ChildItem -Path $USER_DATA_DIR -Filter "*.json" -ErrorAction SilentlyContinue
    $users = @{}

    foreach ($file in $userFiles) {
        try {
            $userData = Get-Content $file.FullName -Raw | ConvertFrom-Json
            $users[$userData.email] = $userData
        } catch {
            # Skip invalid files
        }
    }

    return $users
}

function Get-CurrentUser {
    param($Email)

    if ([string]::IsNullOrWhiteSpace($Email)) {
        return $null
    }

    $users = Get-AllUsers
    return $users[$Email]
}

function Save-User {
    param(
        [Parameter(Mandatory=$true)]
        [hashtable]$UserData
    )

    Initialize-UserManagement

    $userFile = Join-Path $USER_DATA_DIR "$($UserData.email -replace '[^a-zA-Z0-9]', '_').json"
    $UserData.createdAt = if ($UserData.createdAt) { $UserData.createdAt } else { (Get-Date).ToString("yyyy-MM-dd HH:mm:ss") }
    $UserData.updatedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")

    $UserData | ConvertTo-Json -Depth 10 | Set-Content $userFile -Force

    # Update cache
    $script:USERS[$UserData.email] = $UserData
}

function Get-LastUsedUser {
    if (Test-Path $LAST_USER_FILE) {
        return Get-Content $LAST_USER_FILE -Raw -ErrorAction SilentlyContinue
    }
    return $null
}

function Set-LastUsedUser {
    param($Email)
    $Email | Out-File $LAST_USER_FILE -Force -Encoding utf8
}

function Get-GitCurrentUser {
    $email = git config user.email 2>$null
    $name = git config user.name 2>$null

    if ([string]::IsNullOrWhiteSpace($email)) {
        return $null
    }

    return @{
        email = $email
        name = $name
        initials = if ($name) { ($name -split '\s+' | ForEach-Object { $_[0] }) -join '' } else { "U" }
    }
}

function Set-GitUser {
    param(
        [string]$Name,
        [string]$Email
    )

    if (-not [string]::IsNullOrWhiteSpace($Name)) {
        git config user.name $Name 2>$null | Out-Null
    }

    if (-not [string]::IsNullOrWhiteSpace($Email)) {
        git config user.email $Email 2>$null | Out-Null
    }
}

function New-UserProfile {
    param(
        [string]$Name,
        [string]$Email,
        [string]$Initials,
        [string]$DefaultRemote = "origin",
        [string[]]$PreferredTaskTypes = @("feature", "fix", "chore"),
        [bool]$AutoPush = $false,
        [bool]$Notifications = $true
    )

    # Validate email
    if (-not (Test-ValidEmail -Email $Email)) {
        throw "Invalid email format: $Email"
    }

    # Generate initials if not provided
    if ([string]::IsNullOrWhiteSpace($Initials)) {
        $Initials = Get-InitialsFromName -Name $Name
    }

    $userData = @{
        name = $Name
        email = $Email
        initials = $Initials
        defaultRemote = $DefaultRemote
        preferredTaskTypes = $PreferredTaskTypes
        autoPush = $AutoPush
        notifications = $Notifications
        createdAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
        updatedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    }

    Save-User -UserData $userData
    return $userData
}

function Show-UserBanner {
    param($User)

    Write-Host "==================================================" -ForegroundColor Magenta
    Write-Host "  CURRENT USER" -ForegroundColor Magenta
    Write-Host "==================================================" -ForegroundColor Magenta
    Write-Host "  Name    : " -NoNewline
    Write-Host $User.name -ForegroundColor Yellow
    Write-Host "  Email   : " -NoNewline
    Write-Host $User.email -ForegroundColor Cyan
    Write-Host "  Initials: " -NoNewline
    Write-Host $User.initials -ForegroundColor Green
    Write-Host "==================================================" -ForegroundColor Magenta
    Write-Host ""
}

function Show-UserSelectionMenu {
    $users = Get-AllUsers
    $gitUser = Get-GitCurrentUser

    # Auto-detect: If git user exists and has profile, use it
    if ($gitUser -and $users[$gitUser.email]) {
        $selectedUser = $users[$gitUser.email]
        $script:CURRENT_USER = $selectedUser
        Set-LastUsedUser -Email $selectedUser.email
        return $selectedUser
    }

    # Check last used user
    $lastEmail = Get-LastUsedUser
    if ($lastEmail -and $users[$lastEmail]) {
        $selectedUser = $users[$lastEmail]
        $script:CURRENT_USER = $selectedUser
        return $selectedUser
    }

    Clear-Host
    Write-Host "==================================================" -ForegroundColor Magenta
    Write-Host "  === USER SELECTION ===" -ForegroundColor Magenta
    Write-Host "==================================================" -ForegroundColor Magenta
    Write-Host ""

    # If git user detected
    if ($gitUser) {
        Write-Info "Git user detected: $($gitUser.name) <$($gitUser.email)>"
        Write-Host ""
    }

    if ($users.Count -eq 0) {
        Write-Warning "No users found. Please create a new user profile."
        Write-Host ""

        $name = Read-Host -Prompt "Enter your name"
        $email = if ($gitUser) { $gitUser.email } else { Read-Host -Prompt "Enter your email" }
        $initials = Read-Host -Prompt "Enter your initials (optional, press Enter to skip)"

        if ([string]::IsNullOrWhiteSpace($initials)) {
            $initials = Get-InitialsFromName -Name $name
        }

        if ([string]::IsNullOrWhiteSpace($email)) {
            Write-Err "Email is required!"
            Start-Sleep -Seconds 2
            return $null
        }

        if (-not (Test-ValidEmail -Email $email)) {
            Write-Err "Invalid email format!"
            Start-Sleep -Seconds 2
            return $null
        }

        $newUser = New-UserProfile -Name $name -Email $email -Initials $initials
        Set-GitUser -Name $name -Email $email
        Set-LastUsedUser -Email $email

        Write-Success "User profile created: $($newUser.name)"
        Start-Sleep -Seconds 2

        $script:CURRENT_USER = $newUser
        return $newUser
    }

    # Show existing users
    Write-Info "Select a user profile:"
    Write-Host ""

    $userList = $users.Values | ForEach-Object { $_ }
    $i = 1

    foreach ($user in $userList) {
        $isCurrent = if ($gitUser -and $gitUser.email -eq $user.email) { " [CURRENT GIT]" } else { "" }
        Write-Host "  $i. " -NoNewline -ForegroundColor Cyan
        Write-Host $user.name -ForegroundColor White -NoNewline
        Write-Host " <$($user.email)>$isCurrent" -ForegroundColor Gray
        $i++
    }
    Write-Host "  $i. " -NoNewline -ForegroundColor Green
    Write-Host "Create new user profile" -ForegroundColor Green
    Write-Host "  0. " -NoNewline -ForegroundColor Red
    Write-Host "Exit" -ForegroundColor Red
    Write-Host ""

    $choice = Read-Host -Prompt "Select user [0-$i]"

    if ($choice -eq "0") {
        exit
    }

    $choiceInt = [int]$choice

    if ($choiceInt -eq $i) {
        # Create new user
        Write-Host ""
        Write-Info "Create new user profile"
        Write-Host ""

        $name = Read-Host -Prompt "Enter your name"
        $email = if ($gitUser) { $gitUser.email } else { Read-Host -Prompt "Enter your email" }

        if ([string]::IsNullOrWhiteSpace($email)) {
            Write-Err "Email is required!"
            Start-Sleep -Seconds 2
            return $null
        }

        if (-not (Test-ValidEmail -Email $email)) {
            Write-Err "Invalid email format!"
            Start-Sleep -Seconds 2
            return $null
        }

        if ($users[$email]) {
            Write-Err "User with this email already exists!"
            Start-Sleep -Seconds 2
            return $null
        }

        $initials = Read-Host -Prompt "Enter your initials (optional, press Enter to skip)"

        if ([string]::IsNullOrWhiteSpace($initials)) {
            $initials = Get-InitialsFromName -Name $name
        }

        $newUser = New-UserProfile -Name $name -Email $email -Initials $initials
        Set-GitUser -Name $name -Email $email
        Set-LastUsedUser -Email $email

        Write-Success "User profile created: $($newUser.name)"
        Start-Sleep -Seconds 2

        $script:CURRENT_USER = $newUser
        return $newUser
    }

    if ($choiceInt -gt 0 -and $choiceInt -le $users.Count) {
        $selectedUser = $userList[$choiceInt - 1]
        Set-GitUser -Name $selectedUser.name -Email $selectedUser.email
        Set-LastUsedUser -Email $selectedUser.email

        Write-Success "Switched to: $($selectedUser.name)"
        Start-Sleep -Seconds 1

        $script:CURRENT_USER = $selectedUser
        return $selectedUser
    }

    Write-Err "Invalid choice"
    Start-Sleep -Seconds 2
    return $null
}

function Show-UserManagementMenu {
    while ($true) {
        Clear-Host
        Write-Host "==================================================" -ForegroundColor Magenta
        Write-Host "  === USER MANAGEMENT ===" -ForegroundColor Magenta
        Write-Host "==================================================" -ForegroundColor Magenta
        Write-Host ""

        $users = Get-AllUsers
        $currentEmail = if ($script:CURRENT_USER) { $script:CURRENT_USER.email } else { (Get-GitCurrentUser).email }

        Write-Info "Current User: " -NoNewline
        if ($script:CURRENT_USER) {
            Write-Host "$($script:CURRENT_USER.name) <$($script:CURRENT_USER.email)>" -ForegroundColor Yellow
        } else {
            Write-Host "None" -ForegroundColor Gray
        }

        Write-Host ""
        Write-Info "Available Users: $($users.Count)"
        foreach ($user in $users.Values) {
            $marker = if ($currentEmail -eq $user.email) { "*" } else { " " }
            Write-Host "  $marker $($user.name) <$($user.email)>" -ForegroundColor Cyan
        }

        Write-Host ""
        Write-Host "1. Switch User" -ForegroundColor White
        Write-Host "2. Create New User" -ForegroundColor White
        Write-Host "3. Edit Current User Profile" -ForegroundColor White
        Write-Host "4. Delete User" -ForegroundColor Yellow
        Write-Host "5. Back to Main Menu" -ForegroundColor White
        Write-Host ""

        $choice = Read-Host -Prompt "Select [1-5]"

        switch ($choice) {
            '1' {
                $newUser = Show-UserSelectionMenu
                if ($newUser) {
                    Write-Success "Switched to: $($newUser.name)"
                    Start-Sleep -Seconds 2
                }
            }
            '2' {
                Clear-Host
                Write-Info "Create New User"
                Write-Host ""

                $name = Read-Host -Prompt "Name"
                $email = Read-Host -Prompt "Email"

                if ([string]::IsNullOrWhiteSpace($email)) {
                    Write-Err "Email is required!"
                    Start-Sleep -Seconds 2
                    continue
                }

                if (-not (Test-ValidEmail -Email $email)) {
                    Write-Err "Invalid email format!"
                    Start-Sleep -Seconds 2
                    continue
                }

                if ($users[$email]) {
                    Write-Err "User already exists!"
                    Start-Sleep -Seconds 2
                    continue
                }

                $initials = Read-Host -Prompt "Initials (optional)"

                if ([string]::IsNullOrWhiteSpace($initials)) {
                    $initials = Get-InitialsFromName -Name $name
                }

                $newUser = New-UserProfile -Name $name -Email $email -Initials $initials
                Write-Success "User created: $($newUser.name)"
                Start-Sleep -Seconds 2
            }
            '3' {
                if (-not $script:CURRENT_USER) {
                    Write-Err "No current user selected!"
                    Start-Sleep -Seconds 2
                    continue
                }

                Clear-Host
                Write-Info "Edit User Profile: $($script:CURRENT_USER.name)"
                Write-Host ""

                $newName = Read-Host -Prompt "Name [$($script:CURRENT_USER.name)]"
                $newInitials = Read-Host -Prompt "Initials [$($script:CURRENT_USER.initials)]"
                $newRemote = Read-Host -Prompt "Default Remote [$($script:CURRENT_USER.defaultRemote)]"
                $autoPush = Read-Host -Prompt "Auto Push? (y/n) [$($script:CURRENT_USER.autoPush)]"

                $updatedUser = $script:CURRENT_USER.Clone()

                if (-not [string]::IsNullOrWhiteSpace($newName)) {
                    $updatedUser.name = $newName
                    Set-GitUser -Name $newName -Email $updatedUser.email
                }

                if (-not [string]::IsNullOrWhiteSpace($newInitials)) {
                    $updatedUser.initials = $newInitials
                }

                if (-not [string]::IsNullOrWhiteSpace($newRemote)) {
                    $updatedUser.defaultRemote = $newRemote
                }

                if ($autoPush -eq 'y' -or $autoPush -eq 'Y') {
                    $updatedUser.autoPush = $true
                } elseif ($autoPush -eq 'n' -or $autoPush -eq 'N') {
                    $updatedUser.autoPush = $false
                }

                Save-User -UserData $updatedUser
                $script:CURRENT_USER = $updatedUser

                Write-Success "Profile updated!"
                Start-Sleep -Seconds 2
            }
            '4' {
                Write-Host ""
                Write-Warning "Delete User"
                Write-Host ""

                $i = 1
                foreach ($user in $users.Values) {
                    Write-Host "  $i. " -NoNewline -ForegroundColor Cyan
                    Write-Host "$($user.name) <$($user.email)>" -ForegroundColor White
                    $i++
                }
                Write-Host "  0. Cancel" -ForegroundColor Gray
                Write-Host ""

                $delChoice = Read-Host -Prompt "Select user to delete [0-$($users.Count)]"

                if ($delChoice -eq "0") {
                    continue
                }

                $delInt = [int]$delChoice
                $userToDelete = ($users.Values)[$delInt - 1]

                if ($userToDelete) {
                    Write-Host ""
                    $confirm = Read-Host -Prompt "Delete $($userToDelete.name)? (y/n)"

                    if ($confirm -eq 'y') {
                        $userFile = Join-Path $USER_DATA_DIR "$($userToDelete.email -replace '[^a-zA-Z0-9]', '_').json"
                        Remove-Item $userFile -Force -ErrorAction SilentlyContinue

                        if ($script:CURRENT_USER -and $script:CURRENT_USER.email -eq $userToDelete.email) {
                            $script:CURRENT_USER = $null
                        }

                        Write-Success "User deleted!"
                        Start-Sleep -Seconds 2
                    }
                }
            }
            '5' {
                return
            }
            default {
                Write-Err "Invalid choice"
                Start-Sleep -Seconds 1
            }
        }
    }
}

function Get-InitialsFromName {
    param($Name)

    if ([string]::IsNullOrWhiteSpace($Name)) {
        return "U"
    }

    $parts = $Name -split '\s+'
    $initials = ""

    foreach ($part in $parts) {
        if ($part.Length -gt 0) {
            $initials += $part[0]
        }
    }

    return $initials.ToUpper()
}

function Test-ValidEmail {
    param($Email)

    if ([string]::IsNullOrWhiteSpace($Email)) {
        return $false
    }

    return $Email -match '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
}

function Show-UserQuickSwitch {
    param([switch]$Inline)

    $users = Get-AllUsers
    $gitUser = Get-GitCurrentUser

    if ($users.Count -le 1) {
        return
    }

    if ($Inline) {
        Write-Host ""
        Write-Host "[Quick Switch User]" -ForegroundColor Magenta
    }

    Write-Host ""
    $i = 1
    foreach ($user in $users.Values) {
        $isCurrent = if ($gitUser.email -eq $user.email) { " [CURR]" } else { "" }
        Write-Host "  $i. " -NoNewline -ForegroundColor Cyan
        Write-Host "$($user.name)$isCurrent" -ForegroundColor White
        $i++
    }
    Write-Host "  0. Cancel" -ForegroundColor Gray

    $choice = Read-Host -Prompt "Switch to"

    if ($choice -eq "0") {
        return
    }

    $idx = [int]$choice - 1
    $userList = $users.Values | ForEach-Object { $_ }

    if ($idx -ge 0 -and $idx -lt $userList.Count) {
        $targetUser = $userList[$idx]
        Set-GitUser -Name $targetUser.name -Email $targetUser.email
        Set-LastUsedUser -Email $targetUser.email
        $script:CURRENT_USER = $targetUser

        Write-Success "Switched to: $($targetUser.name)"
        Start-Sleep -Seconds 1
    }
}

# ============================================
# PRODUCTIVITY STATS FUNCTIONS
# ============================================

function Initialize-StatsDirectory {
    if (-not (Test-Path $STATS_DIR)) {
        New-Item -ItemType Directory -Path $STATS_DIR -Force | Out-Null
    }
}

function Get-TodayStatsFile {
    Initialize-StatsDirectory
    $today = Get-Date -Format "yyyy-MM-dd"
    return Join-Path $STATS_DIR "stats-$today.json"
}

function Get-WeekStatsFile {
    Initialize-StatsDirectory
    $weekStart = (Get-Date).AddDays(-[int](Get-Date).DayOfWeek).AddDays(-6)
    $weekKey = $weekStart.ToString("yyyy-MM-dd")
    return Join-Path $STATS_DIR "week-$weekKey.json"
}

function Load-TodayStats {
    $statsFile = Get-TodayStatsFile
    if (Test-Path $statsFile) {
        try {
            return Get-Content $statsFile -Raw | ConvertFrom-Json
        } catch {
            return @{ commits = 0; branchesCreated = 0; branchesMerged = 0; lastCommitTime = $null }
        }
    }
    return @{ commits = 0; branchesCreated = 0; branchesMerged = 0; lastCommitTime = $null }
}

function Save-TodayStats {
    param($Stats)

    $statsFile = Get-TodayStatsFile
    $Stats.updatedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    $Stats | ConvertTo-Json -Depth 10 | Set-Content $statsFile -Force
}

function Update-StatCounter {
    param(
        [ValidateSet('commits', 'branchesCreated', 'branchesMerged')]
        $Counter
    )

    $stats = Load-TodayStats
    $stats.$Counter = ($stats.$Counter -as [int]) + 1
    $stats.lastCommitTime = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")

    Save-TodayStats -Stats $stats

    # Update session stats
    $script:SESSION_STATS[$Counter] = $script:SESSION_STATS[$Counter] + 1
}

function Show-DailyStats {
    $stats = Load-TodayStats
    Write-Host ""
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  TODAY'S PRODUCTIVITY STATS" -ForegroundColor Cyan
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  Commits today      : " -NoNewline
    Write-Host $stats.commits -ForegroundColor Green
    Write-Host "  Branches created   : " -NoNewline
    Write-Host $stats.branchesCreated -ForegroundColor Yellow
    Write-Host "  Branches merged    : " -NoNewline
    Write-Host $stats.branchesMerged -ForegroundColor Magenta
    if ($stats.lastCommitTime) {
        Write-Host "  Last commit        : " -NoNewline
        Write-Host $stats.lastCommitTime -ForegroundColor Gray
    }
    Write-Host "==================================================" -ForegroundColor Gray
    Write-Host ""
}

function Get-WeekStats {
    $weekStart = (Get-Date).AddDays(-[int](Get-Date).DayOfWeek).AddDays(-6)
    $totalStats = @{ commits = 0; branchesCreated = 0; branchesMerged = 0; days = @{} }

    for ($i = 0; $i -lt 7; $i++) {
        $day = $weekStart.AddDays($i)
        $dayKey = $day.ToString("yyyy-MM-dd")
        $dayFile = Join-Path $STATS_DIR "stats-$dayKey.json"

        if (Test-Path $dayFile) {
            try {
                $dayStats = Get-Content $dayFile -Raw | ConvertFrom-Json
                $totalStats.commits += $dayStats.commits
                $totalStats.branchesCreated += $dayStats.branchesCreated
                $totalStats.branchesMerged += $dayStats.branchesMerged
                $totalStats.days[$dayKey] = $dayStats
            } catch { }
        }
    }

    return $totalStats
}

function Show-WeeklySummary {
    $weekStats = Get-WeekStats

    Clear-Host
    Write-Host "==================================================" -ForegroundColor Magenta
    Write-Host "  WEEKLY PRODUCTIVITY SUMMARY" -ForegroundColor Magenta
    Write-Host "==================================================" -ForegroundColor Magenta
    Write-Host ""

    $weekStart = (Get-Date).AddDays(-[int](Get-Date).DayOfWeek).AddDays(-6)
    $weekEnd = $weekStart.AddDays(6)

    Write-Host "Period: " -NoNewline
    Write-Host "$($weekStart.ToString('MMM dd')) - $($weekEnd.ToString('MMM dd, yyyy'))" -ForegroundColor Cyan
    Write-Host ""

    Write-Host "Total Commits        : " -NoNewline
    Write-Host $weekStats.commits -ForegroundColor Green
    Write-Host "Branches Created     : " -NoNewline
    Write-Host $weekStats.branchesCreated -ForegroundColor Yellow
    Write-Host "Branches Merged      : " -NoNewline
    Write-Host $weekStats.branchesMerged -ForegroundColor Magenta

    Write-Host ""
    Write-Host "Daily Breakdown:" -ForegroundColor Cyan
    Write-Host ""

    $dayNames = @('Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')
    for ($i = 0; $i -lt 7; $i++) {
        $day = $weekStart.AddDays($i)
        $dayKey = $day.ToString("yyyy-MM-dd")
        $dayName = $dayNames[[int]$day.DayOfWeek]
        $isToday = $dayKey -eq (Get-Date -Format "yyyy-MM-dd")

        if ($weekStats.days.ContainsKey($dayKey)) {
            $dayStats = $weekStats.days[$dayKey]
            $dayLabel = if ($isToday) { "$dayName (Today)" } else { $dayName }
            Write-Host "  $dayLabel : " -NoNewline -ForegroundColor White
            Write-Host "$($dayStats.commits) commits" -ForegroundColor Green
        } else {
            Write-Host "  $dayName : " -NoNewline -ForegroundColor Gray
            Write-Host "No activity" -ForegroundColor DarkGray
        }
    }

    Write-Host ""
    Write-Host "==================================================" -ForegroundColor Gray
    Write-Host ""

    Read-Host -Prompt "Press Enter to continue"
}

# ============================================
# TASK TEMPLATES FUNCTIONS
# ============================================

function Show-TaskTemplates {
    Write-Host ""
    Write-Host "Select task type:" -ForegroundColor Cyan
    Write-Host ""

    $i = 1
    $templatesList = $script:TASK_TEMPLATES.GetEnumerator() | ForEach-Object { $_ }

    foreach ($template in $templatesList) {
        $emoji = $template.Value.emoji
        $name = $template.Value.name
        $key = $template.Key

        # Try to display emoji, fallback to bullet if unsupported
        try {
            $emojiDisplay = if ($emoji -eq [char]0x274C) { "X" }
                           elseif ($emoji -eq [char]0x2605) { "*" }
                           elseif ($emoji -eq [char]0x1F4D6) { "#" }
                           elseif ($emoji -eq [char]0x1F3A8) { "~" }
                           elseif ($emoji -eq [char]0x267B) { "@" }
                           elseif ($emoji -eq [char]0x26A1) { "!" }
                           elseif ($emoji -eq [char]0x2705) { "v" }
                           elseif ($emoji -eq [char]0x1F512) { "^" }
                           elseif ($emoji -eq [char]0x2699) { "=" }
                           else { "" }
        } catch {
            $emojiDisplay = ""
        }

        Write-Host "  $i. " -NoNewline
        Write-Host "$emojiDisplay " -NoNewline -ForegroundColor Yellow
        $color = $template.Value.color
        Write-Host "$key" -ForegroundColor $color -NoNewline
        Write-Host " - $name" -ForegroundColor White
        $i++
    }

    Write-Host "  0. " -NoNewline -ForegroundColor Gray
    Write-Host "Skip (default task)" -ForegroundColor Gray
    Write-Host ""

    $choice = Read-Host -Prompt "Select [0-$($script:TASK_TEMPLATES.Count)]"

    if ($choice -eq "0" -or [string]::IsNullOrWhiteSpace($choice)) {
        return $null
    }

    $idx = [int]$choice - 1
    if ($idx -ge 0 -and $idx -lt $templatesList.Count) {
        return $templatesList[$idx]
    }

    return $null
}

function Format-TaskName {
    param(
        $Template,
        $TaskName
    )

    if ($Template) {
        $prefix = $Template.Key
        # Note: Emojis are for display only, not included in branch names
        # Branch names use: template-taskname format
        return "$prefix-$taskName"
    }

    return $taskName
}

# ============================================
# CO-AUTHOR FUNCTIONS
# ============================================

function Show-CoAuthorMenu {
    param([switch]$OneTimeMode)

    while ($true) {
        Clear-Host
        Write-Host "==================================================" -ForegroundColor Magenta
        Write-Host "  === CO-AUTHOR MANAGEMENT ===" -ForegroundColor Magenta
        Write-Host "==================================================" -ForegroundColor Magenta
        Write-Host ""

        if ($script:DEFAULT_CO_AUTHOR) {
            Write-Host "Default Co-Author: " -NoNewline -ForegroundColor Cyan
            Write-Host "$($script:DEFAULT_CO_AUTHOR.name) <$($script:DEFAULT_CO_AUTHOR.email)>" -ForegroundColor Yellow
            Write-Host ""
        } else {
            Write-Gray "No default co-author set"
            Write-Host ""
        }

        Write-Host "1. Set default co-author" -ForegroundColor White
        Write-Host "2. Add one-time co-author for this commit" -ForegroundColor Green
        Write-Host "3. Clear default co-author" -ForegroundColor Yellow
        Write-Host "4. View saved co-authors" -ForegroundColor White
        Write-Host "5. Back" -ForegroundColor White
        Write-Host ""

        $choice = Read-Host -Prompt "Select [1-5]"

        switch ($choice) {
            '1' {
                $name = Read-Host -Prompt "Co-author name"
                $email = Read-Host -Prompt "Co-author email"

                if (-not [string]::IsNullOrWhiteSpace($name) -and -not [string]::IsNullOrWhiteSpace($email)) {
                    $script:DEFAULT_CO_AUTHOR = @{ name = $name; email = $email }
                    $script:CO_AUTHORS[$email] = @{ name = $name; email = $email }
                    Write-Success "Default co-author set: $name <$email>"
                    Start-Sleep -Seconds 2
                }
            }
            '2' {
                $name = Read-Host -Prompt "Co-author name"
                $email = Read-Host -Prompt "Co-author email"

                if (-not [string]::IsNullOrWhiteSpace($name) -and -not [string]::IsNullOrWhiteSpace($email)) {
                    # Save to list for future use
                    $script:CO_AUTHORS[$email] = @{ name = $name; email = $email }
                    return @{ name = $name; email = $email }
                }
                Write-Err "Invalid input"
                Start-Sleep -Seconds 1
                return $null
            }
            '3' {
                $script:DEFAULT_CO_AUTHOR = $null
                Write-Success "Default co-author cleared"
                Start-Sleep -Seconds 2
            }
            '4' {
                Write-Host ""
                Write-Info "Saved Co-Authors:"
                foreach ($author in $script:CO_AUTHORS.Values) {
                    Write-Host "  - $($author.name) <$($author.email)>" -ForegroundColor Cyan
                }
                Write-Host ""
                Read-Host -Prompt "Press Enter to continue"
            }
            '5' {
                return $null
            }
        }
    }
}

function Format-CoAuthorTrailer {
    param($CoAuthor)

    if ($CoAuthor) {
        return "Co-Authored-By: $($CoAuthor.name) <$($CoAuthor.email)>"
    }
    return $null
}

# ============================================
# QUICK ACTIONS MENU
# ============================================

function Show-QuickActionsMenu {
    while ($true) {
        Clear-Host
        Write-Host "==================================================" -ForegroundColor Cyan
        Write-Host "  === QUICK ACTIONS ===" -ForegroundColor Cyan
        Write-Host "==================================================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "1. Recent branches (last 10 modified)" -ForegroundColor White
        Write-Host "2. Stash list" -ForegroundColor White
        Write-Host "3. View recent commits (today)" -ForegroundColor White
        Write-Host "4. Quick status check" -ForegroundColor White
        Write-Host "5. Conflict detection before push" -ForegroundColor Yellow
        Write-Host "6. Safe mode (dry-run push)" -ForegroundColor Yellow
        Write-Host "7. Back to main menu" -ForegroundColor White
        Write-Host ""

        $choice = Read-Host -Prompt "Select [1-7]"

        switch ($choice) {
            '1' { Show-RecentBranches }
            '2' { Show-StashList }
            '3' { Show-RecentCommits }
            '4' { Show-QuickStatus }
            '5' { Test-PushConflicts }
            '6' { Invoke-DryRunPush }
            '7' { return }
        }
    }
}

function Show-RecentBranches {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  RECENT BRANCHES (Last 10 Modified)" -ForegroundColor Cyan
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host ""

    $currentBranch = git branch --show-current
    $branches = git branch --format='%(refname:short)|%(committerdate:unix)' |
        Where-Object { $_ -notmatch 'main|master' } |
        ForEach-Object {
            $parts = $_ -split '\|'
            @{
                name = $parts[0]
                timestamp = [int]$parts[1]
            }
        } |
        Sort-Object -Property timestamp -Descending |
        Select-Object -First 10

    if ($branches.Count -eq 0) {
        Write-Warning "No recent branches found"
        Write-Host ""
        Read-Host -Prompt "Press Enter to continue"
        return
    }

    foreach ($branch in $branches) {
        $isCurrent = if ($branch.name -eq $currentBranch) { "*" } else { " " }
        $lastCommit = git log -1 --format="%ar | %s" $branch.name 2>$null

        Write-Host "$isCurrent " -NoNewline -ForegroundColor Green
        Write-Host $branch.name -ForegroundColor White -NoNewline
        Write-Host " - $lastCommit" -ForegroundColor Gray
    }

    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

function Show-StashList {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  STASH LIST" -ForegroundColor Cyan
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host ""

    $stashes = git stash list 2>$null

    if ([string]::IsNullOrWhiteSpace($stashes)) {
        Write-Gray "No stashes found"
        Write-Host ""
        Write-Host "Stash is empty. Your working directory is clean or no stashed changes." -ForegroundColor Yellow
    } else {
        Write-Host "Available stashes:" -ForegroundColor Yellow
        Write-Host ""
        $stashes -split "`n" | ForEach-Object {
            if ($_ -match '^stash@\{(\d+)\}:(.+)$') {
                $index = $matches[1]
                $message = $matches[2].Trim()
                Write-Host "  [$index] " -NoNewline -ForegroundColor Cyan
                Write-Host $message -ForegroundColor White
            }
        }

        Write-Host ""
        Write-Host "Actions:" -ForegroundColor Yellow
        Write-Host "  git stash apply stash@{n}  - Apply stash without removing" -ForegroundColor Gray
        Write-Host "  git stash pop stash@{n}    - Apply and remove stash" -ForegroundColor Gray
        Write-Host "  git stash drop stash@{n}   - Remove stash" -ForegroundColor Gray
        Write-Host "  git stash show stash@{n}   - Show stash contents" -ForegroundColor Gray
    }

    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

function Show-RecentCommits {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  RECENT COMMITS (Today)" -ForegroundColor Cyan
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host ""

    $today = Get-Date -Format "yyyy-MM-dd"
    $commits = git log --since="$today 00:00:00" --pretty=format:"%h|%an|%ae|%s|%ar" 2>$null

    if ([string]::IsNullOrWhiteSpace($commits)) {
        Write-Gray "No commits found today"
    } else {
        Write-Host "Commits made today ($today):" -ForegroundColor Yellow
        Write-Host ""

        $commits -split "`n" | ForEach-Object {
            $parts = $_ -split '\|', 5
            if ($parts.Count -eq 5) {
                $hash = $parts[0]
                $author = $parts[1]
                $subject = $parts[3]
                $time = $parts[4]

                Write-Host "  $hash " -NoNewline -ForegroundColor Green
                Write-Host "- " -NoNewline -ForegroundColor Gray
                Write-Host $subject -ForegroundColor White
                Write-Host "      by $author ($time)" -ForegroundColor DarkGray -NoNewline
                Write-Host ""
            }
        }
    }

    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

function Show-QuickStatus {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  QUICK STATUS CHECK" -ForegroundColor Cyan
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host ""

    # Branch info
    $currentBranch = git branch --show-current 2>$null
    Write-Host "Branch          : " -NoNewline
    Write-Host $currentBranch -ForegroundColor Yellow

    # Remote tracking
    $upstream = git rev-parse --abbrev-ref --symbolic-full-name "@{u}" 2>$null
    if ($upstream) {
        Write-Host "Remote tracking : " -NoNewline
        Write-Host $upstream -ForegroundColor Cyan
    } else {
        Write-Host "Remote tracking : " -NoNewline
        Write-Gray "Not set"
    }

    # Unpushed commits
    $unpushed = git log "@{u}..HEAD" --oneline 2>$null
    if ($unpushed) {
        $unpushedCount = ($unpushed -split "`n").Count
        Write-Host "Unpushed commits: " -NoNewline
        Write-Host "$unpushedCount commit(s) pending" -ForegroundColor Yellow
    } else {
        Write-Host "Unpushed commits: " -NoNewline
        Write-Success "Sync"
    }

    # Working directory status
    $status = git status --porcelain 2>$null
    $changes = Get-FileChanges
    if ($changes) {
        $totalChanges = $changes.Modified.Count + $changes.Added.Count + $changes.Deleted.Count + $changes.Renamed.Count
        Write-Host "Working dir      : " -NoNewline
        Write-Host "$totalChanges file(s) changed" -ForegroundColor Yellow

        if ($changes.Modified.Count -gt 0) {
            Write-Host "  - Modified: $($changes.Modified.Count)" -ForegroundColor Gray
        }
        if ($changes.Added.Count -gt 0) {
            Write-Host "  - Added: $($changes.Added.Count)" -ForegroundColor Gray
        }
        if ($changes.Deleted.Count -gt 0) {
            Write-Host "  - Deleted: $($changes.Deleted.Count)" -ForegroundColor Gray
        }
    } else {
        Write-Host "Working dir      : " -NoNewline
        Write-Success "Clean"
    }

    # Stash count
    $stashCount = (git stash list 2>$null | Measure-Object -Line).Lines
    Write-Host "Stashes         : " -NoNewline
    if ($stashCount -gt 0) {
        Write-Host "$stashCount stash(es)" -ForegroundColor Cyan
    } else {
        Write-Host "None" -ForegroundColor Gray
    }

    Write-Host ""
    Write-Host "==================================================" -ForegroundColor Gray
    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

function Test-PushConflicts {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Yellow
    Write-Host "  CONFLICT DETECTION BEFORE PUSH" -ForegroundColor Yellow
    Write-Host "==================================================" -ForegroundColor Yellow
    Write-Host ""

    $currentBranch = git branch --show-current 2>$null
    $remoteBranch = "origin/$currentBranch"

    Write-Info "Checking for potential conflicts..."

    # Fetch remote
    Write-Gray "Fetching from remote..."
    git fetch origin $currentBranch 2>$null | Out-Null

    # Check if remote exists
    $remoteExists = git branch -r --list "$remoteBranch" 2>$null
    if (-not $remoteExists) {
        Write-Success "No remote branch found - Safe to push (new branch)"
        Write-Host ""
        Read-Host -Prompt "Press Enter to continue"
        return
    }

    # Check for divergence
    $localAhead = git rev-list --count "@{u}..HEAD" 2>$null
    $remoteAhead = git rev-list --count "HEAD..@{u}" 2>$null

    Write-Host ""
    Write-Host "Analysis:" -ForegroundColor Cyan
    Write-Host "  Local commits ahead of remote: $localAhead" -ForegroundColor White
    Write-Host "  Remote commits ahead of local: $remoteAhead" -ForegroundColor White

    if ([int]$remoteAhead -gt 0) {
        Write-Host ""
        Write-Warning "POTENTIAL CONFLICT DETECTED!"
        Write-Host ""
        Write-Host "Remote has commits that are not in your local branch." -ForegroundColor Yellow
        Write-Host "Pushing without pulling first will cause issues." -ForegroundColor Yellow
        Write-Host ""
        Write-Host "Recommended actions:" -ForegroundColor Cyan
        Write-Host "  1. Pull with rebase: git pull origin $currentBranch --rebase" -ForegroundColor White
        Write-Host "  2. Resolve conflicts if any" -ForegroundColor White
        Write-Host "  3. Push: git push origin $currentBranch" -ForegroundColor White
    } elseif ([int]$localAhead -eq 0 -and [int]$remoteAhead -eq 0) {
        Write-Host ""
        Write-Success "Branch is in sync with remote"
    } else {
        Write-Host ""
        Write-Success "Safe to push - No conflicts expected"
    }

    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

function Invoke-DryRunPush {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Yellow
    Write-Host "  SAFE MODE - DRY RUN PUSH" -ForegroundColor Yellow
    Write-Host "==================================================" -ForegroundColor Yellow
    Write-Host ""

    $currentBranch = git branch --show-current 2>$null

    Write-Info "Simulating push without actually pushing..."
    Write-Host ""

    # Run git push with --dry-run flag
    $dryRunResult = git push --dry-run --verbose origin $currentBranch 2>&1

    Write-Host "Dry run output:" -ForegroundColor Cyan
    Write-Host ""

    $hasWarning = $false
    $hasError = $false

    foreach ($line in $dryRunResult -split "`n") {
        if ($line -match 'error|failed|rejected') {
            Write-Host "  $line" -ForegroundColor Red
            $hasError = $true
        } elseif ($line -match 'warning') {
            Write-Host "  $line" -ForegroundColor Yellow
            $hasWarning = $true
        } else {
            Write-Host "  $line" -ForegroundColor Gray
        }
    }

    Write-Host ""

    if ($LASTEXITCODE -eq 0 -and -not $hasError) {
        Write-Success "Dry run successful - Push should work!"
        Write-Host ""
        Write-Host "What would be pushed:" -ForegroundColor Cyan
        $commits = git log "@{u}..HEAD" --oneline 2>$null
        if ($commits) {
            foreach ($commit in $commits -split "`n") {
                Write-Host "  $commit" -ForegroundColor White
            }
        } else {
            Write-Gray "  Nothing new (up-to-date)"
        }
    } else {
        Write-Err "Dry run failed - Issues detected!"
        Write-Host ""
        Write-Host "Please resolve the issues above before pushing." -ForegroundColor Yellow
    }

    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

# Banner dengan info lengkap
function Show-Banner {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  === AUTO COMMIT - YULITIANI HUB ===" -ForegroundColor Cyan
    Write-Host "==================================================" -ForegroundColor Cyan

    # Show current user from git config
    $gitUserName = git config user.name 2>$null
    $gitUserEmail = git config user.email 2>$null
    if ($gitUserName) {
        Write-Host "  Git User      : " -NoNewline
        Write-Host "$gitUserName <$gitUserEmail>" -ForegroundColor Magenta
    } elseif ($script:CURRENT_USER) {
        Write-Host "  User          : " -NoNewline
        Write-Host "$($script:CURRENT_USER.name) <$($script:CURRENT_USER.email)>" -ForegroundColor Magenta
    }

    # Show today's stats
    $todayStats = Load-TodayStats
    Write-Host "  Today's Stats : " -NoNewline
    Write-Host "$($todayStats.commits) commits, $($todayStats.branchesCreated) branches" -ForegroundColor Green

    $currentBranch = git branch --show-current 2>$null
    if ($currentBranch) {
        Write-Host "  Branch Aktif  : " -NoNewline
        Write-Host $currentBranch -ForegroundColor Yellow
    }

    # Remote status (behind/ahead of origin)
    $upstream = git rev-parse --abbrev-ref --symbolic-full-name "@{u}" 2>$null
    if ($upstream) {
        $localAhead = git rev-list --count "@{u}..HEAD" 2>$null
        $remoteAhead = git rev-list --count "HEAD..@{u}" 2>$null

        if ($localAhead -gt 0 -and $remoteAhead -gt 0) {
            Write-Host "  Remote Status : " -NoNewline
            Write-Host "Ahead $localAhead, Behind $remoteAhead" -ForegroundColor Yellow
        } elseif ($localAhead -gt 0) {
            Write-Host "  Remote Status : " -NoNewline
            Write-Host "Ahead $localAhead (unpushed)" -ForegroundColor Cyan
        } elseif ($remoteAhead -gt 0) {
            Write-Host "  Remote Status : " -NoNewline
            Write-Host "Behind $remoteAhead (pull needed)" -ForegroundColor Yellow
        } else {
            Write-Host "  Remote Status : " -NoNewline
            Write-Host "Sync with origin" -ForegroundColor Green
        }
    }

    # Recent team activity summary
    $recentCommits = git log main --since="2 days ago" --pretty=format:"%an" 2>$null
    if ($recentCommits) {
        $uniqueContributors = ($recentCommits -split "`n" | Select-Object -Unique | Measure-Object).Count
        $totalCommits = ($recentCommits -split "`n" | Measure-Object).Count
        Write-Host "  Team Activity : " -NoNewline
        Write-Host "$totalCommits commits by $uniqueContributors contributor(s)" -ForegroundColor Gray
    }

    if (Test-Path "package.json") {
        $appVer = (Get-Content package.json | ConvertFrom-Json).version
        Write-Host "  Versi Saat Ini: " -NoNewline
        Write-Host "v$appVer" -ForegroundColor Cyan
    }

    $status = git status --porcelain 2>$null
    if ($status) {
        $changeCount = ($status -split "`n").Count
        Write-Host "  Uncommitted   : " -NoNewline
        Write-Host "$changeCount file(s)" -ForegroundColor Yellow
    } else {
        Write-Host "  Uncommitted   : " -NoNewline
        Write-Host "Bersih (0 file)" -ForegroundColor Green
    }

    # Unpushed commits check
    $unpushed = git log "@{u}..HEAD" --oneline 2>$null
    if ($unpushed) {
        $unpushedCount = ($unpushed -split "`n").Count
        Write-Host "  Unpushed      : " -NoNewline
        Write-Host "$unpushedCount commit(s) -> Siap dipush" -ForegroundColor Cyan
    } else {
        Write-Host "  Unpushed      : " -NoNewline
        Write-Host "0 commit(s) (Sync)" -ForegroundColor DarkGray
    }

    Write-Host "==================================================" -ForegroundColor Gray
    Write-Host ""
}

function Get-TodayDate {
    return Get-Date -Format "yyyy-MM-dd"
}

function Test-GitRepo {
    $result = git rev-parse --git-dir 2>$null
    return $LASTEXITCODE -eq 0
}

function Show-TeamActivity {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host "  === TEAM ACTIVITY ===" -ForegroundColor Cyan
    Write-Host "==================================================" -ForegroundColor Cyan
    Write-Host ""

    # 1. Last 5 commits to main from any user
    Write-Info "Last 5 commits to main:"
    Write-Host ""
    $mainCommits = git log main --pretty=format:"%h|%an|%ae|%ar|%s" -5 2>$null
    if ($mainCommits) {
        $mainCommits -split "`n" | ForEach-Object {
            $parts = $_ -split '\|', 5
            if ($parts.Count -eq 5) {
                $hash = $parts[0]
                $author = $parts[1]
                $email = $parts[2]
                $time = $parts[3]
                $subject = $parts[4]

                Write-Host "  $hash " -NoNewline -ForegroundColor Green
                Write-Host "- " -NoNewline -ForegroundColor Gray
                Write-Host $subject -ForegroundColor White
                Write-Host "      by $author <$email> ($time)" -ForegroundColor DarkGray -NoNewline
                Write-Host ""
            }
        }
    } else {
        Write-Gray "  No commits found on main"
    }

    Write-Host ""
    Write-Host "--------------------------------------------------" -ForegroundColor Gray
    Write-Host ""

    # 2. All remote branches with author and last update time
    Write-Info "All remote branches:"
    Write-Host ""

    # Fetch latest remote info
    Write-Gray "Fetching remote branch info..."
    git fetch origin 2>$null | Out-Null
    Write-Host ""

    $remoteBranches = git branch -r --format='%(refname:short)|%(committername)|%(committerdate:iso8601)' |
        Where-Object { $_ -notmatch 'HEAD|main|master' }

    if ($remoteBranches) {
        $branchList = @()
        $now = Get-Date

        foreach ($rb in $remoteBranches -split "`n") {
            if ([string]::IsNullOrWhiteSpace($rb)) { continue }

            $parts = $rb -split '\|', 3
            if ($parts.Count -eq 3) {
                $branchName = $parts[0]
                $author = $parts[1]
                $dateStr = $parts[2]

                try {
                    $commitDate = [DateTime]::Parse($dateStr)
                    $timeAgo = $now - $commitDate

                    $isActive = if ($timeAgo.TotalHours -lt 24) { $true } else { $false }

                    $branchList += @{
                        name = $branchName
                        author = $author
                        date = $commitDate
                        timeAgo = $timeAgo
                        isActive = $isActive
                    }
                } catch {
                    # Skip invalid date
                }
            }
        }

        # Sort by date descending
        $branchList = $branchList | Sort-Object -Property { $_.date } -Descending

        foreach ($branch in $branchList) {
            $timeStr = if ($branch.timeAgo.TotalHours -lt 1) {
                "$([int]$branch.timeAgo.TotalMinutes)m ago"
            } elseif ($branch.timeAgo.TotalHours -lt 24) {
                "$([int]$branch.timeAgo.TotalHours)h ago"
            } else {
                "$([int]$branch.timeAgo.TotalDays)d ago"
            }

            $activeMarker = if ($branch.isActive) { "[ACTIVE]" } else { "" }

            Write-Host "  $($branch.name) " -NoNewline -ForegroundColor Cyan
            if ($branch.isActive) {
                Write-Host $activeMarker -NoNewline -ForegroundColor Green
            }
            Write-Host ""
            Write-Host "    by $($branch.author) • $timeStr" -ForegroundColor Gray
        }
    } else {
        Write-Gray "  No remote branches found"
    }

    Write-Host ""
    Write-Host "--------------------------------------------------" -ForegroundColor Gray
    Write-Host ""

    # 3. Active branches summary
    Write-Info "Active branches (updated in last 24 hours):"
    Write-Host ""

    $activeCount = 0
    if ($remoteBranches) {
        foreach ($branch in $branchList) {
            if ($branch.isActive) {
                $activeCount++
                Write-Host "  $($activeCount). $($branch.name)" -ForegroundColor Green
                Write-Host "     by $($branch.author)" -ForegroundColor Gray
            }
        }
    }

    if ($activeCount -eq 0) {
        Write-Gray "  No active branches in the last 24 hours"
    }

    Write-Host ""
    Write-Host "==================================================" -ForegroundColor Gray
    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

function Sync-WithRemote {
    Clear-Host
    Write-Host "==================================================" -ForegroundColor Green
    Write-Host "  === SYNC WITH REMOTE ===" -ForegroundColor Green
    Write-Host "==================================================" -ForegroundColor Green
    Write-Host ""

    $currentBranch = git branch --show-current 2>$null
    $status = git status --porcelain 2>$null

    if ($status) {
        Write-Warning "Uncommitted changes detected!"
        Write-Host "Please commit or stash your changes first." -ForegroundColor Yellow
        Write-Host ""
        $autoStash = Read-Host -Prompt "Auto-stash changes? (y/n)"

        if ($autoStash -eq 'y') {
            Write-Gray "Stashing changes..."
            git stash push -m "Auto-stash before sync" 2>$null | Out-Null
            if ($LASTEXITCODE -eq 0) {
                Write-Success "Changes stashed"
            } else {
                Write-Err "Failed to stash changes"
                Start-Sleep -Seconds 3
                return
            }
        } else {
            Write-Info "Sync cancelled"
            Start-Sleep -Seconds 2
            return
        }
    }

    Write-Info "Fetching from remote..."
    git fetch origin 2>$null | Out-Null

    if ($LASTEXITCODE -ne 0) {
        Write-Err "Failed to fetch from remote"
        Start-Sleep -Seconds 3
        return
    }

    Write-Success "Fetch successful"

    # Check if main needs pull
    $localAhead = git rev-list --count "origin/main..main" 2>$null
    $remoteAhead = git rev-list --count "main..origin/main" 2>$null

    Write-Host ""
    Write-Host "Main branch status:" -ForegroundColor Cyan
    Write-Host "  Local ahead of remote: $localAhead commits" -ForegroundColor White
    Write-Host "  Remote ahead of local: $remoteAhead commits" -ForegroundColor White

    if ([int]$remoteAhead -gt 0) {
        Write-Host ""
        Write-Info "Pulling latest changes from origin/main with rebase..."

        # Switch to main if not already
        if ($currentBranch -ne "main") {
            Write-Gray "Switching to main..."
            git checkout main 2>$null | Out-Null
        }

        $pullResult = git pull origin main --rebase --autostash 2>&1

        if ($LASTEXITCODE -eq 0) {
            Write-Success "Successfully pulled and rebased main"
        } else {
            Write-Err "Pull failed!"
            Write-Host "Error:" -ForegroundColor Red
            foreach ($line in $pullResult -split "`n") {
                Write-Host "  $line" -ForegroundColor Red
            }

            if ($pullResult -match "conflict") {
                git rebase --abort 2>&1 | Out-Null
                Write-Warning "Rebase aborted due to conflicts"
                Write-Host "Please resolve conflicts manually" -ForegroundColor Yellow
            }

            # Restore stash if any
            if ($status -and $autoStash -eq 'y') {
                Write-Gray "Restoring stashed changes..."
                git stash pop 2>$null | Out-Null
            }

            Start-Sleep -Seconds 5
            return
        }
    } else {
        Write-Host ""
        Write-Success "Main is up-to-date with origin/main"
    }

    # Return to original branch if we switched
    if ($currentBranch -ne "main" -and $currentBranch) {
        Write-Gray "Returning to $currentBranch..."
        git checkout $currentBranch 2>$null | Out-Null
    }

    # Restore stash if any
    if ($status -and $autoStash -eq 'y') {
        Write-Gray "Restoring stashed changes..."
        git stash pop 2>$null | Out-Null
    }

    Write-Host ""
    Write-Success "Sync complete!"
    Write-Host ""
    Read-Host -Prompt "Press Enter to continue"
}

function Show-MainMenu {
    Show-Banner

    if (-not (Test-GitRepo)) {
        Write-Err 'ERROR: Ini bukan Git repository'
        Write-Info "Jalankan script ini di folder project Git Anda"
        Read-Host -Prompt "Press Enter to exit"
        exit
    }

    Write-Info "=== MENU UTAMA ==="
    Write-Host "1. Mulai task baru (buat branch baru)" -ForegroundColor White
    Write-Host "2. Lanjut task kemarin (pilih branch existing)" -ForegroundColor White
    Write-Host "3. Team Activity (view all remote branches & commits)" -ForegroundColor Cyan
    Write-Host "4. Commit manual (tanpa monitoring)" -ForegroundColor White
    Write-Host "5. Hapus branch (Cleanup)" -ForegroundColor Yellow
    Write-Host "6. Sync with Remote (pull main dengan rebase)" -ForegroundColor Green
    Write-Host "7. User Management (Switch/Edit Users)" -ForegroundColor Magenta
    Write-Host "8. Settings" -ForegroundColor White
    Write-Host "9. Quick Actions (Recent branches, Stash, Status, Safe mode)" -ForegroundColor Cyan
    Write-Host "10. Quick Switch User" -ForegroundColor Gray
    Write-Host "0. Exit" -ForegroundColor White
    Write-Host ""

    $choice = Read-Host -Prompt "Pilih [0-10]"
    return $choice
}

function New-TaskBranch {
    $today = Get-TodayDate
    Write-Host ""
    Write-Info "=== BUAT TASK BARU ==="
    Write-Host "Tanggal: $today" -ForegroundColor White

    # Get user initials from git config user.name
    $gitUserName = git config user.name 2>$null
    $userInitials = if ($script:CURRENT_USER -and $script:CURRENT_USER.initials) {
        $script:CURRENT_USER.initials.ToLower()
    } elseif ($gitUserName) {
        ($gitUserName -split '\s+' | ForEach-Object { $_[0] }) -join ''
    } else {
        ""
    }

    # Show task templates
    Write-Host ""
    $selectedTemplate = Show-TaskTemplates

    # Get task name
    Write-Host ""
    $taskName = Read-Host -Prompt "Nama task"

    if ([string]::IsNullOrWhiteSpace($taskName)) {
        Write-Err 'Nama task tidak boleh kosong'
        Start-Sleep -Seconds 2
        return $null
    }

    # Clean task name
    $taskName = $taskName.ToLower() -replace '[^a-z0-9-]', '-' -replace '--+', '-'

    # Format base branch name: YYYY-MM-DD-userInitials-template-taskname OR YYYY-MM-DD-userInitials-taskname
    $baseBranchName = if ($selectedTemplate) {
        if ($userInitials) {
            "$today-$userInitials-$($selectedTemplate.Key)-$taskName"
        } else {
            "$today-$($selectedTemplate.Key)-$taskName"
        }
    } else {
        if ($userInitials) {
            "$today-$userInitials-$taskName"
        } else {
            "$today-$taskName"
        }
    }

    # Check if branch name exists locally or remotely, auto-increment if collision
    $branchName = $baseBranchName
    $counter = 1

    while ($true) {
        $localExists = git branch --list $branchName 2>$null
        $remoteExists = git branch -r --list "origin/$branchName" 2>$null

        if (-not $localExists -and -not $remoteExists) {
            break
        }

        $counter++
        $branchName = "$baseBranchName-$counter"
    }

    Write-Host ""
    Write-Info "Branch yang akan dibuat: $branchName"

    if ($selectedTemplate) {
        Write-Host "Task type: $($selectedTemplate.Value.name)" -ForegroundColor $selectedTemplate.Value.color
    }

    if ($branchName -ne $baseBranchName) {
        Write-Host "Note: Auto-incremented (name collision detected)" -ForegroundColor Yellow
    }

    $confirm = Read-Host -Prompt "Lanjut? (y/n)"

    if ($confirm -ne 'y') {
        Write-Warning "Dibatalkan"
        Start-Sleep -Seconds 1
        return $null
    }

    Write-Info "Preparing..."

    # Auto commit safety (memastikan file bersih)
    $dirty = git status --porcelain 2>$null
    if ($dirty) {
        Write-Gray "Ada perubahan file. Melakukan auto-commit sebelum pindah branch..."
        Invoke-AutoCommit | Out-Null
    }

    git checkout main 2>$null | Out-Null

    Write-Gray "Pulling latest from main..."
    git pull origin main 2>$null | Out-Null

    $existingBranch = git branch --list $branchName 2>$null
    if ($existingBranch) {
        Write-Err "Branch $branchName sudah ada"
        $useExisting = Read-Host -Prompt "Pakai branch yang sudah ada? (y/n)"
        if ($useExisting -eq 'y') {
            git checkout $branchName 2>$null | Out-Null
            Write-Success "Switch ke branch existing: $branchName"
            Start-Sleep -Seconds 1
            return $branchName
        } else {
            return $null
        }
    }

    Write-Gray "Creating branch..."
    git checkout -b $branchName 2>$null | Out-Null

    if ($LASTEXITCODE -eq 0) {
        Update-StatCounter -Counter 'branchesCreated'
        Write-Success "Branch $branchName berhasil dibuat"
        Start-Sleep -Seconds 1
        return $branchName
    } else {
        Write-Err 'Gagal membuat branch'
        Start-Sleep -Seconds 2
        return $null
    }
}

function Select-ExistingBranch {
    $branches = @(git branch --format='%(refname:short)' | Where-Object { $_ -ne "main" -and $_ -ne "master" })
    
    if ($branches.Count -eq 0) {
        Write-Warning "Tidak ada branch development selain main"
        Write-Info "Silakan buat task baru (opsi 1)"
        Start-Sleep -Seconds 3
        return $null
    }
    
    Write-Host ""
    Write-Info "=== PILIH BRANCH ==="
    Write-Host ""
    
    for ($i = 0; $i -lt $branches.Count; $i++) {
        $branch = $branches[$i]
        $lastCommit = git log -1 --format="%ar" $branch 2>$null
        
        Write-Host "$($i + 1). " -NoNewline
        Write-Host $branch -ForegroundColor White -NoNewline
        Write-Host " (updated $lastCommit)" -ForegroundColor Gray
    }
    Write-Host ""
    
    $choice = Read-Host -Prompt "Pilih branch [1-$($branches.Count)] atau 0 untuk batal"
    
    if ($choice -eq "0") {
        return $null
    }
    
    $index = [int]$choice - 1
    
    if ($index -ge 0 -and $index -lt $branches.Count) {
        $selectedBranch = $branches[$index]
        
        Write-Info "Switching ke: $selectedBranch"
        git checkout $selectedBranch 2>$null | Out-Null
        
        Write-Gray "Pulling latest..."
        git pull origin $selectedBranch 2>$null | Out-Null
        
        Write-Success "Sekarang di branch: $selectedBranch"
        Start-Sleep -Seconds 1
        return $selectedBranch
    } else {
        Write-Err 'Pilihan tidak valid'
        Start-Sleep -Seconds 2
        return $null
    }
}

function Show-AllBranches {
    Show-Banner
    Write-Info "=== SEMUA BRANCH ==="
    Write-Host ""
    
    $currentBranch = git branch --show-current
    $branches = @(git branch --format='%(refname:short)')
    
    foreach ($branch in $branches) {
        $lastCommit = git log -1 --format="%ar | %s" $branch 2>$null
        
        if ($branch -eq $currentBranch) {
            Write-Host "* " -NoNewline -ForegroundColor Green
            Write-Host $branch -ForegroundColor Green -NoNewline
        } else {
            Write-Host "  " -NoNewline
            Write-Host $branch -ForegroundColor White -NoNewline
        }
        
        Write-Host " - $lastCommit" -ForegroundColor Gray
    }
    
    Write-Host ""
    Write-Host "Remote branches:" -ForegroundColor Cyan
    $remoteBranches = git branch -r --format='%(refname:short)' | Where-Object { $_ -notmatch 'HEAD' }
    foreach ($rb in $remoteBranches) {
        Write-Host "  $rb" -ForegroundColor DarkGray
    }
    
    Write-Host ""
    Read-Host -Prompt "Press Enter untuk kembali"
}

function Get-FileChanges {
    $status = git status --porcelain 2>$null
    
    if ([string]::IsNullOrWhiteSpace($status)) {
        return $null
    }
    
    $changes = @{
        Modified = @()
        Added = @()
        Deleted = @()
        Renamed = @()
    }
    
    foreach ($line in $status -split "`n") {
        if ($line.Length -lt 4) { continue }
        
        $statusCode = $line.Substring(0, 2).Trim()
        $file = $line.Substring(3).Trim()
        
        if ($statusCode -eq "R") {
            if ($file -match ' -> ') {
                $parts = $file -split ' -> '
                $file = $parts[1].Trim().Trim([char]34)
            }
        } else {
            $file = $file.Trim([char]34)
        }
        
        if ($file -match '^(node_modules|dist|\.env|\.git|\.claude-users|\.claude-stats|\.codex|storage-data|backups)' -or $file -eq 'nul') { 
            continue 
        }
        
        switch -Regex ($statusCode) {
            '^M'  { $changes.Modified += $file }
            '^A'  { $changes.Added += $file }
            '^D'  { $changes.Deleted += $file }
            '^R'  { $changes.Renamed += $file }
            '^\?\?' { $changes.Added += $file }
        }
    }
    
    $totalChanges = $changes.Modified.Count + $changes.Added.Count + $changes.Deleted.Count + $changes.Renamed.Count
    if ($totalChanges -eq 0) {
        return $null
    }
    
    return $changes
}

function Get-CommitMessage {
    param(
        $changes,
        $CoAuthor = $null
    )

    $allFiles = @($changes.Modified + $changes.Added + $changes.Deleted + $changes.Renamed)

    # Infer conventional commit prefix & scope
    $type = "chore"
    $scope = "app"

    if ($allFiles | Where-Object { $_ -match 'Absensi|LocationTracker|live_positions' }) {
        $scope = "absensi"
        $type = "feat"
    } elseif ($allFiles | Where-Object { $_ -match 'Auth|login|firebaseAuth' }) {
        $scope = "auth"
        $type = "fix"
    } elseif ($allFiles | Where-Object { $_ -match 'Dashboard|Chart|Stats' }) {
        $scope = "dashboard"
        $type = "feat"
    } elseif ($allFiles | Where-Object { $_ -match 'supabase|firebase|config' }) {
        $scope = "config"
        $type = "chore"
    } elseif ($allFiles | Where-Object { $_ -match '\.github|auto-commit|deploy' }) {
        $scope = "ci"
        $type = "chore"
    }

    $details = @()
    if ($changes.Modified.Count -gt 0) {
        $files = ($changes.Modified | ForEach-Object { Split-Path $_ -Leaf }) -join ", "
        $details += "mod: ${files}"
    }
    if ($changes.Added.Count -gt 0) {
        $files = ($changes.Added | ForEach-Object { Split-Path $_ -Leaf }) -join ", "
        $details += "add: ${files}"
    }
    if ($changes.Deleted.Count -gt 0) {
        $files = ($changes.Deleted | ForEach-Object { Split-Path $_ -Leaf }) -join ", "
        $details += "del: ${files}"
    }
    if ($changes.Renamed.Count -gt 0) {
        $files = ($changes.Renamed | ForEach-Object { Split-Path $_ -Leaf }) -join ", "
        $details += "ren: ${files}"
    }

    $summaryStr = $details -join " | "
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

    $message = "${type}(${scope}): ${summaryStr} - ${timestamp}"

    # Add co-author trailer if provided
    if ($CoAuthor) {
        $coAuthorTrailer = Format-CoAuthorTrailer -CoAuthor $CoAuthor
        if ($coAuthorTrailer) {
            $message += "`n`n$coAuthorTrailer"
        }
    } elseif ($script:DEFAULT_CO_AUTHOR) {
        $coAuthorTrailer = Format-CoAuthorTrailer -CoAuthor $script:DEFAULT_CO_AUTHOR
        if ($coAuthorTrailer) {
            $message += "`n`n$coAuthorTrailer"
        }
    }

    return $message
}

function Invoke-AutoCommit {
    param($CoAuthor = $null)

    $changes = Get-FileChanges

    if ($null -eq $changes) {
        return $false
    }

    Write-Host "Adding files..." -NoNewline

    $allChanged = @($changes.Modified + $changes.Added + $changes.Deleted + $changes.Renamed)
    foreach ($file in $allChanged) {
        if ($file -and $file -ne 'nul') {
            git add -- "$file" 2>&1 | Out-Null
        }
    }

    $message = Get-CommitMessage -changes $changes -CoAuthor $CoAuthor
    $commitResult = git commit -m $message 2>&1

    if ($LASTEXITCODE -eq 0) {
        $total = $changes.Modified.Count + $changes.Added.Count + $changes.Deleted.Count + $changes.Renamed.Count
        Write-Host ""
        Write-Success "COMMITTED $total file(s) at $(Get-Date -Format 'HH:mm:ss')"
        Write-Host "  Msg: $message" -ForegroundColor Gray

        # Track commit in stats
        Update-StatCounter -Counter 'commits'

        return $true
    } else {
        return $false
    }
}

function Invoke-ManualCommit {
    Show-Banner
    Write-Info "=== COMMIT MANUAL ==="
    
    $changes = Get-FileChanges
    
    if ($null -eq $changes) {
        Write-Warning "Tidak ada perubahan untuk di-commit"
        Start-Sleep -Seconds 2
        return
    }
    
    Write-Host ""
    Write-Info "File yang akan di-commit:"
    if ($changes.Modified.Count -gt 0) {
        Write-Host "Modified: $($changes.Modified -join ', ')" -ForegroundColor Yellow
    }
    if ($changes.Added.Count -gt 0) {
        Write-Host "Added: $($changes.Added -join ', ')" -ForegroundColor Green
    }
    if ($changes.Deleted.Count -gt 0) {
        Write-Host "Deleted: $($changes.Deleted -join ', ')" -ForegroundColor Red
    }
    
    Write-Host ""
    Write-Info "Commit message options:"
    Write-Host "1. Auto-generate (Smart Conventional Commit)" -ForegroundColor White
    Write-Host "2. Custom message" -ForegroundColor White
    Write-Host ""
    $msgChoice = Read-Host -Prompt "Pilih [1/2]"
    
    git add . 2>&1 | Out-Null
    
    if ($msgChoice -eq "2") {
        $customMsg = Read-Host -Prompt "Masukkan commit message"
        if ([string]::IsNullOrWhiteSpace($customMsg)) {
            $message = Get-CommitMessage -changes $changes
        } else {
            $message = $customMsg
        }
    } else {
        $message = Get-CommitMessage -changes $changes
    }
    
    Write-Gray "Committing..."
    $commitResult = git commit -m $message 2>&1
    
    if ($LASTEXITCODE -eq 0) {
        Write-Success 'Commit berhasil'
        Write-Host "Message: $message" -ForegroundColor Gray
    } else {
        Write-Err 'Commit gagal'
        Write-Host "Error: $commitResult" -ForegroundColor Red
    }
    
    Start-Sleep -Seconds 3
}

function Start-Monitoring {
    param($branchName)
    
    Show-Banner
    Write-Success "=== MONITORING STARTED ==="
    Write-Host "Branch      : " -NoNewline; Write-Host $branchName -ForegroundColor Yellow
    Write-Host "Interval    : " -NoNewline; Write-Host "$MONITORING_INTERVAL detik" -ForegroundColor Yellow
    Write-Host "Status      : " -NoNewline; Write-Host "Running..." -ForegroundColor Green
    Write-Host ""
    Write-Warning "Tekan Ctrl+C atau huruf Q untuk stop monitoring (masuk ke FINISH OPTIONS)"
    Write-Host ""
    Write-Host "----------------------------------------" -ForegroundColor Gray
    
    $script:commitCount = 0
    $script:startTime = Get-Date
    $script:monitoringStopped = $false
    
    try {
        [Console]::TreatControlCAsInput = $true
        
        while (-not $script:monitoringStopped) {
            # Re-enable TreatControlCAsInput setiap iterasi karena eksekusi git.exe me-reset Console Mode Windows
            [Console]::TreatControlCAsInput = $true
            
            if ([Console]::KeyAvailable) {
                $key = [Console]::ReadKey($true)
                if ((($key.Modifiers -band [ConsoleModifiers]::Control) -and ($key.Key -eq 'C')) -or ($key.Key -eq 'Q') -or ($key.Key -eq 'Escape')) {
                    $script:monitoringStopped = $true
                    break
                }
            }
            
            $currentTime = Get-Date -Format "HH:mm:ss"
            Write-Host "[$currentTime] " -NoNewline -ForegroundColor Gray
            Write-Host "Checking..." -NoNewline -ForegroundColor Cyan
            
            $committed = Invoke-AutoCommit
            
            # Segera aktifkan kembali TreatControlCAsInput setelah git.exe selesai di dalam Invoke-AutoCommit
            [Console]::TreatControlCAsInput = $true
            
            if ($committed) {
                $script:commitCount++
            } else {
                Write-Host " No changes" -ForegroundColor DarkGray
            }
            
            for ($i = 0; $i -lt $MONITORING_INTERVAL; $i++) {
                Start-Sleep -Milliseconds 500
                [Console]::TreatControlCAsInput = $true
                
                if ([Console]::KeyAvailable) {
                    $key = [Console]::ReadKey($true)
                    if ((($key.Modifiers -band [ConsoleModifiers]::Control) -and ($key.Key -eq 'C')) -or ($key.Key -eq 'Q') -or ($key.Key -eq 'Escape')) {
                        $script:monitoringStopped = $true
                        break
                    }
                }
            }
        }
    } finally {
        [Console]::TreatControlCAsInput = $false
    }
    
    Write-Host ""
    Write-Host "----------------------------------------" -ForegroundColor Gray
    
    $duration = (Get-Date) - $script:startTime
    Write-Info "Monitoring stopped"
    Write-Host "Duration: " -NoNewline
    Write-Host "$([int]$duration.TotalMinutes) menit $([int]$duration.Seconds) detik" -ForegroundColor Yellow
    Write-Host "Commits : " -NoNewline
    Write-Host $script:commitCount -ForegroundColor Yellow
}

function Show-FinishMenu {
    param($branchName)

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Info "=== FINISH OPTIONS ==="
    Write-Host "Branch: $branchName" -ForegroundColor White
    Write-Host ""
    Write-Host "1. Merge ke main dan push (SELESAI TOTAL & AUTO DEPLOY)" -ForegroundColor White
    Write-Host "2. Push branch ke remote (BACKUP - Recommended)" -ForegroundColor Green
    Write-Host "3. Commit manual jika ada perubahan" -ForegroundColor White
    Write-Host "4. Commit with co-author" -ForegroundColor Magenta
    Write-Host "5. Continue monitoring" -ForegroundColor White
    Write-Host "6. View daily/weekly stats" -ForegroundColor Cyan
    Write-Host "0. Exit tanpa aksi" -ForegroundColor White
    Write-Host ""

    $choice = Read-Host -Prompt "Pilih [0-6]"
    return $choice
}

function Get-PushPreInfo {
    param($sourceBranch, $targetBranch = "origin/$sourceBranch")

    # Get commits that will be pushed
    $commits = git log "$targetBranch..$sourceBranch" --oneline 2>$null
    $commitCount = 0
    $commitList = @()

    if ($commits) {
        $commitList = @($commits -split "`n" | Where-Object { $_ -ne "" })
        $commitCount = $commitList.Count
    }

    # Get files changed with stats
    $fileChanges = git diff "$targetBranch..$sourceBranch" --stat --numstat 2>$null
    $filesAdded = 0
    $filesModified = 0
    $filesDeleted = 0
    $totalSize = 0

    if ($fileChanges) {
        foreach ($line in $fileChanges -split "`n") {
            if ($line -match '^\s*(\d+)\s+(\d+)\s+(.+)$') {
                $additions = [int]$matches[1]
                $deletions = [int]$matches[2]
                $totalSize += $additions + $deletions

                if ($deletions -eq 0 -and $additions -gt 0) {
                    $filesAdded++
                } elseif ($additions -eq 0 -and $deletions -gt 0) {
                    $filesDeleted++
                } else {
                    $filesModified++
                }
            }
        }
    }

    return @{
        CommitCount = $commitCount
        Commits = $commitList
        FilesAdded = $filesAdded
        FilesModified = $filesModified
        FilesDeleted = $filesDeleted
        TotalSize = $totalSize
        FormattedSize = if ($totalSize -gt 1000) { "$([math]::Round($totalSize/1KB, 1)) KB" } else { "$totalSize bytes" }
    }
}

function Show-ProgressIndicator {
    param($Duration = 5)

    $spinner = @('/', '-', '\', '|')
    $spinnerIdx = 0
    $startTime = Get-Date
    $elapsed = 0

    while ($elapsed -lt $Duration) {
        $spinnerChar = $spinner[$spinnerIdx % $spinner.Count]
        $progress = [math]::Min(100, [math]::Round(($elapsed / $Duration) * 100))
        Write-Host "`r[$spinnerChar] Pushing... $progress% " -NoNewline -ForegroundColor Cyan
        Start-Sleep -Milliseconds 100
        $spinnerIdx++
        $elapsed = ((Get-Date) - $startTime).TotalSeconds
    }
    Write-Host "`r[ ] Pushing... 100%    " -NoNewline
}

function Invoke-MergeToMain {
    param($branchName)

    Write-Host ""
    Write-Warning 'PERHATIAN: Ini akan merge branch ke main'
    Write-Host "Branch: $branchName" -ForegroundColor Yellow
    Write-Host ""

    # PRE-MERGE CHECK: Show commits on main since branch start
    Write-Info "=== PRE-MERGE CHECK ==="

    # Get the branch start point (when it was created from main)
    $mergeBase = git merge-base main $branchName 2>$null
    if ($mergeBase) {
        Write-Gray "Checking for new commits on main since branch creation..."

        # Get commits on main that are not in the branch
        $mainAheadCommits = git log "$mergeBase..main" --pretty=format:"%h|%an|%ae|%ar|%s" 2>$null

        if ($mainAheadCommits) {
            Write-Host ""
            Write-Warning "New commits detected on main!"
            Write-Host ""
            Write-Info "Commits on main since your branch was created:"
            Write-Host ""

            $mainAheadCommits -split "`n" | ForEach-Object {
                $parts = $_ -split '\|', 5
                if ($parts.Count -eq 5) {
                    $hash = $parts[0]
                    $author = $parts[1]
                    $email = $parts[2]
                    $time = $parts[3]
                    $subject = $parts[4]

                    Write-Host "  $hash " -NoNewline -ForegroundColor Green
                    Write-Host "- " -NoNewline -ForegroundColor Gray
                    Write-Host $subject -ForegroundColor White
                    Write-Host "      by $author <$email> ($time)" -ForegroundColor DarkGray
                    Write-Host ""
                }
            }

            $syncChoice = Read-Host -Prompt "Sync branch dengan main? [m=merge (recommended), r=rebase, n=skip]"
            if ($syncChoice -eq 'm' -or $syncChoice -eq 'y' -or $syncChoice -eq '') {
                Write-Info "Merging main into $branchName..."
                git checkout $branchName 2>$null | Out-Null
                $mergeResult = git merge main -m "Merge branch 'main' into $branchName" 2>&1

                if ($LASTEXITCODE -eq 0) {
                    Write-Success "Merge successful!"
                } else {
                    Write-Err "Merge failed! Possible conflicts."
                    Write-Host "Error:" -ForegroundColor Red
                    foreach ($line in $mergeResult -split "`n") {
                        Write-Host "  $line" -ForegroundColor Red
                    }

                    if ($mergeResult -match "conflict") {
                        Write-Host ""
                        Write-Warning "Conflicts detected during merge"
                        Write-Info "Please resolve conflicts manually:"
                        Write-Host "  1. Resolve conflicts in affected files" -ForegroundColor White
                        Write-Host "  2. git add <resolved-files>" -ForegroundColor White
                        Write-Host "  3. git commit" -ForegroundColor White
                        Write-Host "  4. Or abort with: git merge --abort" -ForegroundColor Yellow
                    }

                    Start-Sleep -Seconds 5
                    return
                }
            } elseif ($syncChoice -eq 'r') {
                Write-Info "Rebasing $branchName onto main..."
                git checkout $branchName 2>$null | Out-Null
                $rebaseResult = git rebase main 2>&1

                if ($LASTEXITCODE -eq 0) {
                    Write-Success "Rebase successful!"
                } else {
                    Write-Err "Rebase failed! Possible conflicts."
                    Write-Host "Error:" -ForegroundColor Red
                    foreach ($line in $rebaseResult -split "`n") {
                        Write-Host "  $line" -ForegroundColor Red
                    }

                    if ($rebaseResult -match "conflict") {
                        Write-Host ""
                        Write-Warning "Conflicts detected during rebase"
                        Write-Info "Please resolve conflicts manually:"
                        Write-Host "  1. Resolve conflicts in affected files" -ForegroundColor White
                        Write-Host "  2. git add <resolved-files>" -ForegroundColor White
                        Write-Host "  3. git rebase --continue" -ForegroundColor White
                        Write-Host "  4. Or abort with: git rebase --abort" -ForegroundColor Yellow
                    }

                    Start-Sleep -Seconds 5
                    return
                }
            } else {
                Write-Warning "Proceeding without syncing - merge conflicts may occur later"
                Start-Sleep -Seconds 2
            }
        } else {
            Write-Success "No new commits on main - safe to merge"
        }
    }

    Write-Host ""
    $confirm = Read-Host -Prompt "Yakin ingin merge? (y/n)"

    if ($confirm -ne 'y' -and $confirm -ne 'Y' -and $confirm -ne 'yes' -and $confirm -ne 'YES') {
        Write-Warning "Merge dibatalkan"
        Start-Sleep -Seconds 2
        return
    }

    Write-Info "Merging $branchName ke main..."

    Write-Gray "Checking final changes..."
    Invoke-AutoCommit | Out-Null

    Write-Gray "Switching to main..."
    # Force switch and commit if necessary, or just checkout
    $checkoutResult = git checkout main 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Gray "Ada file yang belum di-commit, memastikan semua bersih (Auto-commit)..."
        Invoke-AutoCommit | Out-Null
        git checkout main 2>&1 | Out-Null
    }

    Write-Gray "Memeriksa pembaruan dari remote main..."
    git fetch origin main 2>$null | Out-Null
    $remoteAhead = (git rev-list --count main..origin/main 2>$null).Trim()
    if ([int]$remoteAhead -gt 0) {
        Write-Gray "Pulling latest main from remote ($remoteAhead commit baru)..."
        $pullMainResult = git pull origin main --no-rebase 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Err "Gagal menarik pembaruan (pull) dari main remote!"
            Write-Host "Error Detail:" -ForegroundColor Red
            foreach ($line in $pullMainResult) { Write-Host "  $line" -ForegroundColor Red }
            Start-Sleep -Seconds 5
            return
        }
    } else {
        Write-Gray "Main branch sudah up-to-date dengan remote main."
    }

    Write-Gray "Merging..."
    $mergeResult = git merge $branchName --no-ff -m "merge ${branchName}: completed task" 2>&1

    if ($LASTEXITCODE -eq 0) {
        Write-Gray "Membuat Versi Baru (Auto-versioning)..."
        npm version patch --no-git-tag-version 2>&1 | Out-Null
        git add package.json package-lock.json 2>&1 | Out-Null
        $newVer = (Get-Content package.json | ConvertFrom-Json).version
        git commit -m "chore(release): bump version to v$newVer" 2>&1 | Out-Null
        Write-Success "Berhasil menaikkan versi aplikasi menjadi v$newVer"

        # PRE-PUSH INFORMATION DISPLAY
        Write-Host ""
        Write-Info "=== PRE-PUSH INFORMATION ==="
        $pushInfo = Get-PushPreInfo -sourceBranch "main" -targetBranch "origin/main"

        Write-Host "Commits to push : " -NoNewline
        Write-Host "$($pushInfo.CommitCount) commit(s)" -ForegroundColor Cyan

        if ($pushInfo.CommitCount -gt 0) {
            Write-Host ""
            Write-Host "Commits:" -ForegroundColor Yellow
            foreach ($commit in $pushInfo.Commits) {
                Write-Host "  $commit" -ForegroundColor Gray
            }
        }

        Write-Host ""
        Write-Host "Files changed    : " -NoNewline
        Write-Host "+$($pushInfo.FilesAdded) ~$($pushInfo.FilesModified) -$($pushInfo.FilesDeleted)" -ForegroundColor Cyan
        Write-Host "Estimated size  : " -NoNewline
        Write-Host "$($pushInfo.FormattedSize) ($($pushInfo.TotalSize) lines changed)" -ForegroundColor Cyan
        Write-Host ""

        Write-Gray "Pushing to remote..."

        # Pastikan push dijalankan dari folder repo (Start-Job tidak mewarisi working directory saat ini)
        $repoRoot = (git rev-parse --show-toplevel 2>$null).Trim()
        if ([string]::IsNullOrWhiteSpace($repoRoot)) {
            $repoRoot = (Get-Location).Path
        }

        # Run push in background job to show progress
        # NOTE: Jangan pipe ke Out-Null saat assign, karena itu membuat $pushJob jadi $null
        $pushJob = Start-Job -ScriptBlock {
            param($repo)
            $output = git -C $repo push origin main 2>&1
            @{ Output = $output; ExitCode = $LASTEXITCODE }
        } -ArgumentList $repoRoot

        if (-not $pushJob) {
            Write-Warning "Gagal membuat background job untuk push. Menjalankan push normal..."
            $pushOutput = git -C $repoRoot push origin main 2>&1
            $exitCode = $LASTEXITCODE
        } else {
            # Show animated progress while push is running
            while ($pushJob.State -eq "Running") {
                Show-ProgressIndicator -Duration 1
                Start-Sleep -Milliseconds 200
            }
            Write-Host ""

            $pushResult = Receive-Job -Job $pushJob
            Remove-Job -Job $pushJob -Force

            $pushOutput = $pushResult.Output -join "`n"
            $exitCode = $pushResult.ExitCode
        }

        if ($exitCode -eq 0) {
            Write-Host ""
            Write-Success "=== PUSH SUCCESSFUL ==="
            Write-Host "Branch $branchName berhasil di-merge dan push ke main" -ForegroundColor Green
            Write-Host ""
            Write-Host "Summary:" -ForegroundColor Cyan
            Write-Host "  - Version bumped to: v$newVer" -ForegroundColor White
            Write-Host "  - Commits pushed: $($pushInfo.CommitCount)" -ForegroundColor White
            Write-Host "  - Files changed: +$($pushInfo.FilesAdded) ~$($pushInfo.FilesModified) -$($pushInfo.FilesDeleted)" -ForegroundColor White

            # DEPLOYMENT NOTIFICATION
            Write-Host ""
            Write-Success "=== PRODUCTION DEPLOYMENT ==="
            Write-Host "[OK] Perubahan berhasil di-push ke branch main." -ForegroundColor Green
            Write-Host "[DEPLOY] Jika terhubung ke Vercel/hosting, deployment produksi akan terpicu otomatis dari branch main." -ForegroundColor Cyan
            Write-Host "[APPS SCRIPT] Jika ada perubahan di apps-script/Code.gs, ingat update versi deployment Apps Script Production." -ForegroundColor Gray

            Write-Host ""
            $delete = Read-Host -Prompt "Hapus branch $branchName dari local dan remote? (y/n)"
            if ($delete -eq 'y') {
                git branch -d $branchName 2>$null
                git push origin --delete $branchName 2>$null
                Write-Success "Branch dihapus"
            } else {
                Write-Info "Branch tetap disimpan"
            }
        } else {
            Write-Err 'PUSH GAGAL'
            Write-Host ""
            Write-Host "Error Detail:" -ForegroundColor Red

            # Parse and provide specific error guidance
            if ($pushOutput -match "rejected.*non-fast-forward") {
                Write-Err "REJECTED: Remote has commits not in local history"
                Write-Host ""
                Write-Host "Solusi:" -ForegroundColor Yellow
                Write-Host "  1. Pull latest changes: git pull origin main --rebase" -ForegroundColor White
                Write-Host "  2. Resolve conflicts if any" -ForegroundColor White
                Write-Host "  3. Push again: git push origin main" -ForegroundColor White
            } elseif ($pushOutput -match "authentication|credential|permission denied") {
                Write-Err "AUTHENTICATION ERROR"
                Write-Host ""
                Write-Host "Solusi:" -ForegroundColor Yellow
                Write-Host "  1. Check GitHub token/credentials" -ForegroundColor White
                Write-Host "  2. Verify repository access permissions" -ForegroundColor White
                Write-Host "  3. Try: git config --global credential.helper wincred" -ForegroundColor White
            } elseif ($pushOutput -match "could not resolve|network|connection") {
                Write-Err "NETWORK ERROR"
                Write-Host ""
                Write-Host "Solusi:" -ForegroundColor Yellow
                Write-Host "  1. Check internet connection" -ForegroundColor White
                Write-Host "  2. Verify GitHub is accessible: ping github.com" -ForegroundColor White
                Write-Host "  3. Check proxy settings if behind corporate firewall" -ForegroundColor White
            } elseif ($pushOutput -match "protected branch") {
                Write-Err "PROTECTED BRANCH ERROR"
                Write-Host ""
                Write-Host "Solusi:" -ForegroundColor Yellow
                Write-Host "  1. Branch 'main' is protected" -ForegroundColor White
                Write-Host "  2. Use Pull Request workflow instead" -ForegroundColor White
                Write-Host "  3. Or request branch protection rules exemption" -ForegroundColor White
            } else {
                Write-Host "Penyebab kemungkinan:" -ForegroundColor Yellow
                Write-Host "1. Tidak ada akses internet atau GitHub sedang down." -ForegroundColor Gray
                Write-Host "2. Belum ada izin/Akses (Authentication error)." -ForegroundColor Gray
                Write-Host "3. Ada orang lain yang baru saja push ke main." -ForegroundColor Gray
            }

            Write-Host ""
            Write-Host "Raw Output:" -ForegroundColor Gray
            foreach ($line in $pushOutput -split "`n") {
                Write-Host "  $line" -ForegroundColor DarkGray
            }
        }
    } else {
        Write-Err "Merge gagal! Mungkin ada conflict."
        Write-Host "Error Detail:" -ForegroundColor Red
        foreach ($line in $mergeResult) { Write-Host "  $line" -ForegroundColor Red }
        Write-Info "Resolve conflict secara manual, lalu jalankan:"
        Write-Host "  git merge --continue" -ForegroundColor Yellow
    }

    Start-Sleep -Seconds 5
}

function Invoke-PushBranch {
    param($branchName)

    Write-Info "Pushing branch $branchName ke remote..."

    Write-Gray "Checking final changes..."
    Invoke-AutoCommit | Out-Null

    # 1. Fetch remote branch
    Write-Gray "Checking remote status..."
    $fetchResult = git fetch origin $branchName 2>&1

    if ($LASTEXITCODE -eq 0) {
        # Check if local is actually behind remote
        $behindCountStr = git rev-list --count "HEAD..origin/$branchName" 2>$null
        $behindCount = 0
        if ($behindCountStr -match '^\d+$') {
            $behindCount = [int]$behindCountStr
        }

        if ($behindCount -gt 0) {
            # Remote branch has new commits, pull with rebase to sync changes
            Write-Info "Ada $behindCount commit baru di remote. Pulling latest changes (Rebase)..."
            $pullResult = git pull origin $branchName --rebase --autostash 2>&1

            if ($LASTEXITCODE -ne 0) {
                Write-Err "Pull dari remote gagal!"
                Write-Host "Penyebab kemungkinan:" -ForegroundColor Yellow
                if ($pullResult -match "unable to unlink|Invalid argument|Permission denied") {
                    Write-Host "File sedang dikunci oleh aplikasi lain (contoh: Microsoft Excel sedang membuka file .xlsx di direktori kerja)." -ForegroundColor Yellow
                    Write-Info "Tips: Tutup file di Microsoft Excel, lalu jalankan push kembali."
                } else {
                    Write-Host "Ada perubahan di remote (cloud) yang konflik dengan kode di lokal Anda." -ForegroundColor Gray
                }
                Write-Host "Error Detail:" -ForegroundColor Red
                foreach ($line in $pullResult) {
                    Write-Host "  $line" -ForegroundColor Red
                }

                # Abort rebase if stuck
                if ($pullResult -match "conflict") {
                    git rebase --abort 2>&1 | Out-Null
                    Write-Warning "Proses rebase dibatalkan otomatis karena conflict."
                    Write-Info "Silakan resolve conflict secara manual atau gunakan Git desktop."
                }

                Start-Sleep -Seconds 5
                return
            }
        } else {
            Write-Gray "Lokal sudah up-to-date dengan remote (0 commit tertinggal)."
        }
    }

    # PRE-PUSH INFORMATION DISPLAY
    Write-Host ""
    Write-Info "=== PRE-PUSH INFORMATION ==="

    # Determine the remote tracking branch
    $remoteBranch = "origin/$branchName"
    $hasRemote = $false
    $remoteExists = git branch -r --list "$remoteBranch" 2>$null

    if ($remoteExists) {
        $hasRemote = $true
        $pushInfo = Get-PushPreInfo -sourceBranch $branchName -targetBranch $remoteBranch
    } else {
        # New branch - count all commits
        $commits = git log $branchName --oneline 2>$null
        $commitList = @($commits -split "`n" | Where-Object { $_ -ne "" })
        $pushInfo = @{
            CommitCount = $commitList.Count
            Commits = $commitList
            FilesAdded = 0
            FilesModified = 0
            FilesDeleted = 0
            TotalSize = 0
            FormattedSize = "N/A (new branch)"
        }
    }

    Write-Host "Push target      : " -NoNewline
    Write-Host "origin/$branchName" -ForegroundColor Cyan

    Write-Host "Commits to push : " -NoNewline
    if ($hasRemote) {
        Write-Host "$($pushInfo.CommitCount) new commit(s)" -ForegroundColor Cyan
    } else {
        Write-Host "$($pushInfo.CommitCount) commit(s) (new branch)" -ForegroundColor Cyan
    }

    if ($pushInfo.CommitCount -gt 0) {
        Write-Host ""
        Write-Host "Commits:" -ForegroundColor Yellow
        # Show last 10 commits max to avoid spam
        $displayCommits = $pushInfo.Commits | Select-Object -First 10
        foreach ($commit in $displayCommits) {
            Write-Host "  $commit" -ForegroundColor Gray
        }
        if ($pushInfo.CommitCount -gt 10) {
            Write-Host "  ... and $($pushInfo.CommitCount - 10) more" -ForegroundColor DarkGray
        }
    }

    if ($hasRemote) {
        Write-Host ""
        Write-Host "Files changed    : " -NoNewline
        Write-Host "+$($pushInfo.FilesAdded) ~$($pushInfo.FilesModified) -$($pushInfo.FilesDeleted)" -ForegroundColor Cyan
        Write-Host "Estimated size  : " -NoNewline
        Write-Host "$($pushInfo.FormattedSize) ($($pushInfo.TotalSize) lines changed)" -ForegroundColor Cyan
    } else {
        Write-Host ""
        Write-Host "Branch type     : " -NoNewline
        Write-Host "New branch (initial push)" -ForegroundColor Green
    }

    Write-Host ""
    $finalConfirm = Read-Host -Prompt "Lanjut push? (y/n)"
    if ($finalConfirm -ne 'y') {
        Write-Warning "Push dibatalkan"
        return
    }

    Write-Host ""
    Write-Gray "Starting push..."

    # Pastikan push dijalankan dari folder repo (Start-Job tidak mewarisi working directory saat ini)
    $repoRoot = (git rev-parse --show-toplevel 2>$null).Trim()
    if ([string]::IsNullOrWhiteSpace($repoRoot)) {
        $repoRoot = (Get-Location).Path
    }

    # Run push in background job to show progress
    # NOTE: Jangan pipe ke Out-Null saat assign, karena itu membuat $pushJob jadi $null
    $pushJob = Start-Job -ScriptBlock {
        param($repo, $branch)
        $output = git -C $repo push origin $branch 2>&1
        @{ Output = $output; ExitCode = $LASTEXITCODE }
    } -ArgumentList $repoRoot, $branchName

    if (-not $pushJob) {
        Write-Warning "Gagal membuat background job untuk push. Menjalankan push normal..."
        $pushOutput = git -C $repoRoot push origin $branchName 2>&1
        $exitCode = $LASTEXITCODE
    } else {
        # Show animated progress while push is running
        while ($pushJob.State -eq "Running") {
            Show-ProgressIndicator -Duration 1
            Start-Sleep -Milliseconds 200
        }
        Write-Host ""

        $pushResult = Receive-Job -Job $pushJob
        Remove-Job -Job $pushJob -Force

        $pushOutput = $pushResult.Output -join "`n"
        $exitCode = $pushResult.ExitCode
    }

    Write-Host ""

    if ($exitCode -eq 0) {
        Write-Success "=== PUSH SUCCESSFUL ==="
        Write-Host "Branch $branchName berhasil di-push ke remote" -ForegroundColor Green
        Write-Host ""
        Write-Host "Summary:" -ForegroundColor Cyan
        Write-Host "  - Branch: origin/$branchName" -ForegroundColor White
        Write-Host "  - Commits pushed: $($pushInfo.CommitCount)" -ForegroundColor White
        if ($hasRemote) {
            Write-Host "  - Files changed: +$($pushInfo.FilesAdded) ~$($pushInfo.FilesModified) -$($pushInfo.FilesDeleted)" -ForegroundColor White
            Write-Host "  - Size changed: $($pushInfo.FormattedSize)" -ForegroundColor White
        }

        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Cyan
        Write-Host "  - Branch tersimpan di cloud, aman untuk kerja di device lain" -ForegroundColor White
        Write-Host "  - Lanjut coding, atau merge ke main saat siap" -ForegroundColor White
        Write-Host "  - URL: https://github.com/[repo]/tree/$branchName" -ForegroundColor Gray

    } else {
        Write-Err 'PUSH GAGAL'
        Write-Host ""
        Write-Host "Error Detail:" -ForegroundColor Red

        # Parse and provide specific error guidance
        if ($pushOutput -match "rejected.*non-fast-forward") {
            Write-Err "REJECTED: Remote has commits not in local history"
            Write-Host ""
            Write-Host "Solusi:" -ForegroundColor Yellow
            Write-Host "  1. Pull latest changes: git pull origin $branchName --rebase" -ForegroundColor White
            Write-Host "  2. Resolve conflicts if any" -ForegroundColor White
            Write-Host "  3. Push again: git push origin $branchName" -ForegroundColor White
        } elseif ($pushOutput -match "authentication|credential|permission denied") {
            Write-Err "AUTHENTICATION ERROR"
            Write-Host ""
            Write-Host "Solusi:" -ForegroundColor Yellow
            Write-Host "  1. Check GitHub token/credentials" -ForegroundColor White
            Write-Host "  2. Verify repository access permissions" -ForegroundColor White
            Write-Host "  3. Try: git config --global credential.helper wincred" -ForegroundColor White
            Write-Host "  4. Or use SSH instead of HTTPS" -ForegroundColor White
        } elseif ($pushOutput -match "could not resolve|network|connection|timed out") {
            Write-Err "NETWORK ERROR"
            Write-Host ""
            Write-Host "Solusi:" -ForegroundColor Yellow
            Write-Host "  1. Check internet connection" -ForegroundColor White
            Write-Host "  2. Verify GitHub is accessible: ping github.com" -ForegroundColor White
            Write-Host "  3. Check proxy settings if behind corporate firewall" -ForegroundColor White
            Write-Host "  4. Try using SSH instead of HTTPS" -ForegroundColor White
        } elseif ($pushOutput -match "refspec|does not appear to be a git repository") {
            Write-Err "CONFIGURATION ERROR"
            Write-Host ""
            Write-Host "Solusi:" -ForegroundColor Yellow
            Write-Host "  1. Check remote URL: git remote -v" -ForegroundColor White
            Write-Host "  2. Add remote if missing: git remote add origin <url>" -ForegroundColor White
        } else {
            Write-Host "Penyebab kemungkinan:" -ForegroundColor Yellow
            Write-Host "1. Tidak ada akses internet atau GitHub sedang down." -ForegroundColor Gray
            Write-Host "2. Belum ada izin/Akses (Authentication error)." -ForegroundColor Gray
            Write-Host "3. Kode di remote lebih baru." -ForegroundColor Gray
        }

        Write-Host ""
        Write-Host "Raw Output:" -ForegroundColor Gray
        foreach ($line in $pushOutput -split "`n") {
            Write-Host "  $line" -ForegroundColor DarkGray
        }
    }

    Start-Sleep -Seconds 5
}

function Show-Settings {
    while ($true) {
        Clear-Host
        Write-Host "==================================================" -ForegroundColor Cyan
        Write-Host "  === SETTINGS ===" -ForegroundColor Cyan
        Write-Host "==================================================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "Current Settings:" -ForegroundColor White
        Write-Host "  Monitoring Interval : $MONITORING_INTERVAL detik" -ForegroundColor Yellow
        Write-Host "  Sound Notification  : $ENABLE_SOUND" -ForegroundColor Yellow
        Write-Host "  Auto Deploy         : Vercel / Production (via branch main)" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "1. Ubah interval monitoring" -ForegroundColor White
        Write-Host "2. Toggle sound notification" -ForegroundColor White
        Write-Host "3. View daily stats" -ForegroundColor Cyan
        Write-Host "4. View weekly summary" -ForegroundColor Cyan
        Write-Host "5. Co-author settings" -ForegroundColor Magenta
        Write-Host "6. Kembali" -ForegroundColor White
        Write-Host ""

        $choice = Read-Host -Prompt "Pilih [1-6]"

        switch ($choice) {
            '1' {
                $newInterval = Read-Host -Prompt 'Interval baru (detik, default 60)'
                $intVal = [int]$newInterval
                if ($intVal -gt 0) {
                    $script:MONITORING_INTERVAL = $intVal
                    Write-Success "Interval diubah menjadi $intVal detik"
                }
                Start-Sleep -Seconds 2
            }
            '2' {
                $script:ENABLE_SOUND = -not $ENABLE_SOUND
                Write-Success "Sound notification: $ENABLE_SOUND"
                Start-Sleep -Seconds 2
            }
            '3' {
                Show-DailyStats
                Read-Host -Prompt "Press Enter to continue"
            }
            '4' {
                Show-WeeklySummary
            }
            '5' {
                Show-CoAuthorMenu
            }
            '6' {
                return
            }
        }
    }
}

function Remove-BranchMenu {
    Show-Banner
    Write-Info "=== HAPUS BRANCH (CLEANUP) ==="
    Write-Host "Pilih mode penghapusan:" -ForegroundColor White
    Write-Host "1. Pilih branch satu per satu" -ForegroundColor White
    Write-Host "2. Hapus SEMUA branch yang sudah di-merge ke main" -ForegroundColor Green
    Write-Host "3. Hapus branch berdasarkan keyword (misal: 2026-01-)" -ForegroundColor White
    Write-Host "4. Kembali" -ForegroundColor White
    Write-Host ""
    
    $choice = Read-Host -Prompt "Pilih [1-4]"
    
    if ($choice -eq "1") {
        $branches = @(git branch --format='%(refname:short)' | Where-Object { $_ -ne "main" -and $_ -ne "master" })
        
        if ($branches.Count -eq 0) {
            Write-Warning "Tidak ada branch development untuk dihapus"
            Start-Sleep -Seconds 2
            return
        }
        
        for ($i = 0; $i -lt $branches.Count; $i++) {
            Write-Host "$($i + 1). $($branches[$i])"
        }
        Write-Host ""
        
        $toDelete = Read-Host -Prompt "Pilih nomor branch yang ingin dihapus (pisahkan dengan koma, misal: 1,3,5) atau 0 untuk batal"
        if ($toDelete -eq "0" -or [string]::IsNullOrWhiteSpace($toDelete)) { return }
        
        $indices = $toDelete -split "," | ForEach-Object { [int]$_.Trim() - 1 }
        
        foreach ($idx in $indices) {
            if ($idx -ge 0 -and $idx -lt $branches.Count) {
                $target = $branches[$idx]
                Write-Info "Deleting local branch: $target"
                
                git branch -d $target 2>$null
                if ($LASTEXITCODE -ne 0) {
                    $force = Read-Host -Prompt "Branch $target belum di-merge. Paksa hapus? (y/n)"
                    if ($force -eq 'y') {
                        git branch -D $target 2>$null
                        Write-Success "Branch $target dipaksa hapus."
                    }
                } else {
                    Write-Success "Branch $target berhasil dihapus."
                }
                
                $deleteRemote = Read-Host -Prompt "Hapus di remote (origin) juga? (y/n)"
                if ($deleteRemote -eq 'y') {
                    git push origin --delete $target 2>$null
                    Write-Success "Branch $target dihapus dari remote."
                }
            }
        }
    }
    elseif ($choice -eq "2") {
        $mergedBranches = @(git branch --merged main | Where-Object { $_ -notmatch 'main' -and $_ -notmatch 'master' } | ForEach-Object { $_.Trim() })
        
        if ($mergedBranches.Count -eq 0) {
            Write-Warning "Tidak ada branch yang sudah di-merge ke main"
            Start-Sleep -Seconds 2
            return
        }
        
        Write-Host "Branch yang akan dihapus:" -ForegroundColor Yellow
        $mergedBranches | ForEach-Object { Write-Host "  - $_" }
        
        $confirm = Read-Host -Prompt "Hapus semua branch ini? (y/n)"
        if ($confirm -eq 'y') {
            foreach ($b in $mergedBranches) {
                $current = git branch --show-current
                if ($b -eq $current) {
                    git checkout main 2>$null | Out-Null
                }
                git branch -d $b 2>$null
                Write-Success "Deleted $b"
            }
            
            $remote = Read-Host -Prompt "Hapus yang sudah di-merge di remote juga? (y/n)"
            if ($remote -eq 'y') {
                foreach ($b in $mergedBranches) {
                    git push origin --delete $b 2>$null
                }
            }
        }
    }
    elseif ($choice -eq "3") {
        $keyword = Read-Host -Prompt "Masukkan keyword (misal: 2026-01)"
        if ([string]::IsNullOrWhiteSpace($keyword)) { return }
        
        $matches = @(git branch --format='%(refname:short)' | Where-Object { $_ -match $keyword -and $_ -ne "main" -and $_ -ne "master" })
        
        if ($matches.Count -eq 0) {
            Write-Warning "Tidak ada branch yang cocok dengan keyword $keyword"
            Start-Sleep -Seconds 2
            return
        }
        
        Write-Host "Branch yang cocok:" -ForegroundColor Yellow
        $matches | ForEach-Object { Write-Host "  - $_" }
        
        $confirm = Read-Host -Prompt "Hapus semua branch ini? (y/n)"
        if ($confirm -eq 'y') {
            foreach ($b in $matches) {
                $current = git branch --show-current
                if ($b -eq $current) {
                    git checkout main 2>$null | Out-Null
                }
                git branch -D $b 2>$null
                Write-Success "Deleted $b"
            }
            
            $remote = Read-Host -Prompt "Hapus di remote juga? (y/n)"
            if ($remote -eq 'y') {
                foreach ($b in $matches) {
                    git push origin --delete $b 2>$null
                }
            }
        }
    }
}

# ============================================
# MAIN SCRIPT EXECUTION
# ============================================

if (-not (Test-GitRepo)) {
    Write-Err 'ERROR: Folder ini bukan Git repository'
    exit
}

# ============================================
# USER SELECTION AT STARTUP
# ============================================
Write-Host ""
Write-Host "==================================================" -ForegroundColor Magenta
Write-Host "  INITIALIZING USER MANAGEMENT..." -ForegroundColor Magenta
Write-Host "==================================================" -ForegroundColor Magenta
Write-Host ""

$script:USERS = Get-AllUsers
$script:CURRENT_USER = Show-UserSelectionMenu

if (-not $script:CURRENT_USER) {
    Write-Err "No user selected. Exiting."
    Start-Sleep -Seconds 2
    exit
}

Write-Host ""
Write-Success "Welcome, $($script:CURRENT_USER.name)!"
Start-Sleep -Seconds 1

$uncommitted = Get-FileChanges
if ($null -ne $uncommitted) {
    Show-Banner
    $currentBranch = git branch --show-current
    $totalFiles = $uncommitted.Modified.Count + $uncommitted.Added.Count + $uncommitted.Deleted.Count + $uncommitted.Renamed.Count
    
    Write-Host ""
    Write-Warning "Terdeteksi $totalFiles uncommitted files di branch: $currentBranch"
    
    if ($uncommitted.Modified.Count -gt 0) {
        Write-Host "  [M] $($uncommitted.Modified.Count) modified" -ForegroundColor Yellow
    }
    if ($uncommitted.Added.Count -gt 0) {
        Write-Host "  [A] $($uncommitted.Added.Count) new files" -ForegroundColor Green
    }
    if ($uncommitted.Deleted.Count -gt 0) {
        Write-Host "  [D] $($uncommitted.Deleted.Count) deleted" -ForegroundColor Red
    }
    
    Write-Host ""
    Write-Info "Auto-committing sekarang..."
    
    $commitSuccess = Invoke-AutoCommit
    
    if ($commitSuccess) {
        Write-Success 'Uncommitted files berhasil di-commit'
        
        if ($currentBranch -ne "main" -and $currentBranch -ne "master") {
            Write-Host ""
            $pushNow = Read-Host -Prompt "Push ke remote sekarang? (y/n)"
            if ($pushNow -eq 'y') {
                Write-Info "Pushing to remote..."
                $pushResult = git push origin $currentBranch 2>&1
                
                if ($LASTEXITCODE -eq 0) {
                    Write-Success 'Berhasil push ke remote'
                } else {
                    Write-Err 'Push gagal'
                    Write-Host "Error: $pushResult" -ForegroundColor Red
                }
            }
        }
        
        Write-Info "Siap untuk melanjutkan"
    } else {
        Write-Err "Gagal commit uncommitted files"
    }
    
    Write-Host ""
    Read-Host -Prompt "Press Enter untuk lanjut ke menu"
}

# AUTO PULL SAAT STARTUP SCRIPT
if (-not $script:hasPulledOnStartup) {
    if (Test-GitRepo) {
        Write-Info "Memeriksa dan memperbarui repository dari remote (git pull origin main)..."
        $currentBranch = git branch --show-current 2>$null
        $dirty = git status --porcelain 2>$null
        if ($dirty) {
            Write-Gray "Auto-stashing perubahan lokal sebelum pull..."
            git stash push -m "Auto-stash before startup pull" 2>$null | Out-Null
        }
        
        git pull origin main 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Success "Berhasil update dari main (git pull origin main)."
        } else {
            Write-Warning "Gagal pull dari main atau sudah up-to-date."
        }

        if ($dirty) {
            Write-Gray "Restoring perubahan lokal..."
            git stash pop 2>$null | Out-Null
        }
        Start-Sleep -Seconds 1
    }
    $script:hasPulledOnStartup = $true
}

while ($true) {
    $menuChoice = Show-MainMenu

    switch ($menuChoice) {
        '1' {
            $branch = New-TaskBranch
            if ($null -ne $branch) {
                Start-Monitoring -branchName $branch
                $finishChoice = Show-FinishMenu -branchName $branch

                switch ($finishChoice) {
                    '1' {
                        Invoke-MergeToMain -branchName $branch
                        Update-StatCounter -Counter 'branchesMerged'
                        Read-Host -Prompt "Press Enter to exit"
                        exit
                    }
                    '2' {
                        Invoke-PushBranch -branchName $branch
                        Read-Host -Prompt "Press Enter to exit"
                        exit
                    }
                    '3' {
                        Invoke-ManualCommit
                    }
                    '4' {
                        $coAuthor = Show-CoAuthorMenu
                        if ($coAuthor) {
                            Invoke-AutoCommit -CoAuthor $coAuthor
                        } else {
                            Invoke-AutoCommit
                        }
                    }
                    '5' {
                        Start-Monitoring -branchName $branch
                    }
                    '6' {
                        Show-DailyStats
                        Read-Host -Prompt "Press Enter to continue"
                    }
                    '0' {
                        Write-Info 'Exit'
                        exit
                    }
                }
            }
        }

        '2' {
            $branch = Select-ExistingBranch
            if ($null -ne $branch) {
                Start-Monitoring -branchName $branch
                $finishChoice = Show-FinishMenu -branchName $branch

                switch ($finishChoice) {
                    '1' {
                        Invoke-MergeToMain -branchName $branch
                        Update-StatCounter -Counter 'branchesMerged'
                        Read-Host -Prompt "Press Enter to exit"
                        exit
                    }
                    '2' {
                        Invoke-PushBranch -branchName $branch
                        Read-Host -Prompt "Press Enter to exit"
                        exit
                    }
                    '3' {
                        Invoke-ManualCommit
                    }
                    '4' {
                        $coAuthor = Show-CoAuthorMenu
                        if ($coAuthor) {
                            Invoke-AutoCommit -CoAuthor $coAuthor
                        } else {
                            Invoke-AutoCommit
                        }
                    }
                    '5' {
                        Start-Monitoring -branchName $branch
                    }
                    '6' {
                        Show-DailyStats
                        Read-Host -Prompt "Press Enter to continue"
                    }
                    '0' {
                        Write-Info 'Exit'
                        exit
                    }
                }
            }
        }

        '3' {
            Show-TeamActivity
        }

        '4' {
            Invoke-ManualCommit
        }

        '5' {
            Remove-BranchMenu
        }

        '6' {
            Sync-WithRemote
        }

        '7' {
            Show-UserManagementMenu
        }

        '8' {
            Show-Settings
        }

        '9' {
            Show-QuickActionsMenu
        }

        '10' {
            Show-UserQuickSwitch -Inline
        }

        '0' {
            # Show session summary before exit
            Write-Host ""
            Write-Host "==================================================" -ForegroundColor Cyan
            Write-Host "  SESSION SUMMARY" -ForegroundColor Cyan
            Write-Host "==================================================" -ForegroundColor Cyan
            Write-Host "  Commits made      : " -NoNewline
            Write-Host $script:SESSION_STATS.commits -ForegroundColor Green
            Write-Host "  Branches created  : " -NoNewline
            Write-Host $script:SESSION_STATS.branchesCreated -ForegroundColor Yellow
            Write-Host "  Branches merged   : " -NoNewline
            Write-Host $script:SESSION_STATS.branchesMerged -ForegroundColor Magenta
            $duration = (Get-Date) - $script:SESSION_STATS.startTime
            Write-Host "  Session duration  : " -NoNewline
            Write-Host "$([int]$duration.TotalHours)h $([int]$duration.TotalMinutes % 60)m" -ForegroundColor Gray
            Write-Host "==================================================" -ForegroundColor Gray
            Write-Host ""
            Write-Info "Goodbye, $($script:CURRENT_USER.name)!"
            exit
        }

        default {
            Write-Warning 'Pilihan tidak valid'
            Start-Sleep -Seconds 2
        }
    }
}
