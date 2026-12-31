<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use App\Models\User;
use App\Models\Kelas;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        \App\Models\Role::insert([
            ['id' => 'admin', 'name' => 'Administrator'],
            ['id' => 'kepala', 'name' => 'Kepala Sekolah'],
            ['id' => 'guru', 'name' => 'Guru Kelas'],
        ]);

        $admin = User::create([
            'name'     => 'Administrator',
            'username' => 'admin',
            'password' => Hash::make('admin123'),
            'role'     => 'admin',
            'active'   => 1,
            'no_telp'  => null,
        ]);

        $kepala = User::create([
            'name'     => 'Ustadzah Aminah, S.Pd.',
            'username' => 'kepala',
            'password' => Hash::make('kepala123'),
            'role'     => 'kepala',
            'active'   => 1,
            'no_telp'  => '0812-0000-0001',
        ]);

        $guruA = User::create([
            'name'     => 'Ustadzah Siti Rahmah',
            'username' => 'guru_a',
            'password' => Hash::make('guru123'),
            'role'     => 'guru',
            'active'   => 1,
            'no_telp'  => '0812-1111-2222',
        ]);

        $guruB = User::create([
            'name'     => 'Ustadzah Dewi Nursanti',
            'username' => 'guru_b',
            'password' => Hash::make('guru123'),
            'role'     => 'guru',
            'active'   => 1,
            'no_telp'  => '0813-3333-4444',
        ]);



        $kelasA = Kelas::create([
            'name'    => 'Kelas A',
            'guru_id' => $guruA->id,
        ]);

        Kelas::create([
            'name'    => 'Kelas B',
            'guru_id' => $guruB->id,
        ]);

        $this->call([
            DataSekolahSeeder::class,
            TahunAjaranSeeder::class,
            TemaSeeder::class,
        ]);
    }
}
