<div class="tb">
    <button class="menu-toggle" id="menuToggle">☰</button>
    <div class="tbt">
        <h2 data-page-title>@yield('page-title', 'Beranda')</h2>
        <p data-page-subtitle>@yield('page-subtitle', \App\Models\DataSekolah::getData()?->name . ' - ' . \App\Models\TahunAjaran::getActive()?->name)</p>
    </div>
    <div class="tbr">
            <div style="position:relative">
                <div class="notif-bell" id="notifBell">
                    🔔
                    <span class="notif-count" id="notifCount" style="display:none">0</span>
                </div>
                <div class="notif-dropdown" id="notifDropdown">
                    <div class="nd-head">
                        <span>Notifikasi</span>
                        <button class="btn bo bxs" id="btnBacaSemua">Tandai semua dibaca</button>
                    </div>
                    <div id="notifList">
                        <div style="padding:20px;text-align:center;color:var(--txt3);font-size:12px">
                            ⏳ Memuat...
                        </div>
                    </div>
                </div>
            </div>
        <span class="rbdg {{ Auth::user()?->roleBadge() ?? '' }}">
            {{ Auth::user()?->roleText() ?? 'Tamu' }}
        </span>
        <span style="font-size:11.5px;color:var(--txt3)">{{ now()->format('d/m/Y') }}</span>
    </div>
</div>
