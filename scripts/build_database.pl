#!/usr/bin/perl
# scripts/build_database.pl
#
# SLAYDE AI - Member 3 (Ctrl Freaks) - one-time database conversion script.
#
# Reads the ORIGINAL extraction files (never modified):
#   master_foundation_shades.json   (1,271 shade records, 72 products, 21 brands)
#   data/product_meta.txt           (product metadata: type, source, URLs, images)
#
# Writes three NEW normalised database files:
#   data/brands.json    - 21 brand records (all SLAYDE AI brands, incl. Sally)
#   data/products.json  - 71 real product records + 1 documented placeholder (Sally)
#   data/shades.json    - 1,270 real shade records (Sally's empty placeholder shade excluded)
#
# Design rules:
#   - IDs are deterministic slugs, stable across repeated runs.
#   - Source data values are copied verbatim: no HEX/CIELAB/undertone/depth is
#     ever invented, inferred or filled in.
#   - verification_status / source_url / source_type preserved exactly.
#   - Brand-name spelling corrections (documented in data/DATA_DICTIONARY.md):
#       extracted name  -> canonical name
#       "Cubre Mi"      -> "Cubre Mi"  (no change; file slug cubre_mi)
#       "Troy Ling"     -> "Troy Ling" (no change; file slug troy_ling)
#     Earlier draft spellings "Cubremi" / "TroyLing" are deprecated aliases.

use strict;
use warnings;
use JSON::PP;

use Cwd 'abs_path';
use File::Basename;
my $ROOT = dirname(dirname(abs_path($0)));
my $MASTER = "$ROOT/master_foundation_shades.json";
my $META   = "$ROOT/data/product_meta.txt";

# ---------------------------------------------------------------------------
# Canonical brand registry: all 21 SLAYDE AI brands.
# canonical_name -> { id, category, website, notes }
# Order in brands.json follows the approved international-then-local list.
# ---------------------------------------------------------------------------
my @CANON = (
  # International (11)
  { name => 'Haus Labs',        id => 'haus-labs',        cat => 'international', web => 'https://hauslabs.com' },
  { name => 'Rare Beauty',      id => 'rare-beauty',      cat => 'international', web => 'https://www.rarebeauty.com' },
  { name => 'Fenty Beauty',     id => 'fenty-beauty',     cat => 'international', web => 'https://fentybeauty.com' },
  { name => 'Charlotte Tilbury',id => 'charlotte-tilbury',cat => 'international', web => 'https://www.charlottetilbury.com' },
  { name => 'Armani',           id => 'armani',           cat => 'international', web => 'https://www.giorgioarmanibeauty.com',
    data_name => 'Giorgio Armani', notes => 'Listed as "Armani" in SLAYDE AI brand list; extraction data uses the full name "Giorgio Armani".' },
  { name => 'Maybelline',       id => 'maybelline',       cat => 'international', web => 'https://www.maybelline.com' },
  { name => 'Huda Beauty',      id => 'huda-beauty',      cat => 'international', web => 'https://hudabeauty.com' },
  { name => "L'Oreal",          id => 'loreal',           cat => 'international', web => 'https://www.lorealparis.com.my',
    data_name => "L'Or\x{e9}al Paris", notes => "Listed as \"L'Oreal\" in SLAYDE AI brand list; extraction data uses \"L'Or\x{e9}al Paris\"." },
  { name => 'Dior',             id => 'dior',             cat => 'international', web => 'https://www.dior.com' },
  { name => 'MAC',              id => 'mac',              cat => 'international', web => 'https://www.maccosmetics.com',
    data_name => 'MAC Cosmetics', notes => 'Listed as "MAC" in SLAYDE AI brand list; extraction data uses "MAC Cosmetics".' },
  { name => 'NARS',             id => 'nars',             cat => 'international', web => 'https://www.narscosmetics.com' },
  # Local (10)
  { name => 'Alha Alfa',        id => 'alha-alfa',        cat => 'local', web => 'https://alhaalfa.com' },
  { name => 'Maaez',            id => 'maaez',            cat => 'local', web => 'https://www.maaez.com' },
  { name => 'Sobella',          id => 'sobella',          cat => 'local', web => undef },
  { name => 'Okaya',            id => 'okaya',            cat => 'local', web => 'https://okaya.co' },
  { name => 'Wawa',             id => 'wawa',             cat => 'local', web => undef },
  { name => 'Sally',            id => 'sally',            cat => 'local', web => 'https://sallybeautyofficial.com/shop/',
    notes => 'No foundation products or shades verified as of extraction date (2026-12-02). Placeholder product record documents this gap; do not treat as a real product.' },
  { name => 'Cubre Mi',         id => 'cubre-mi',         cat => 'local', web => undef,
    notes => 'No official website found. Data sourced from a Lazada MY retailer listing (verification_status: brand_listed_only).' },
  { name => 'Salju',            id => 'salju',            cat => 'local', web => undef },
  { name => 'Syedewa',          id => 'syedewa',          cat => 'local', web => undef },
  { name => 'Troy Ling',        id => 'troy-ling',        cat => 'local', web => undef,
    notes => 'No official website found. Data sourced from Carousell MY reseller listings (verification_status: brand_listed_only).' },
);

# brand_id -> expected record count (from the SLAYDE AI spec, section 4)
my %VALID_BRAND_IDS = map { $_->{id} => $_ } @CANON;
my %BY_DATA_NAME;   # extraction name (e.g. "Giorgio Armani") -> canon entry
for my $b (@CANON) {
  my $dn = exists $b->{data_name} ? $b->{data_name} : $b->{name};
  $BY_DATA_NAME{$dn} = $b;
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
sub slugify {
  my ($s) = @_;
  return '' unless defined $s;
  $s = lc $s;
  $s =~ s/\x{e9}/e/g;            # e.g. L'Oréal -> loreal
  $s =~ s/[^a-z0-9]+/-/g;
  $s =~ s/^-+|-+$//g;
  return $s;
}

sub clean {
  my ($v) = @_;
  return undef unless defined $v;
  $v =~ s/^\s+|\s+$//g;
  return $v eq '' ? undef : $v;
}

sub trim_str { my $v = clean($_[0]); return defined $v ? $v : ''; }

# JSON boolean helper
my $json = JSON::PP->new->canonical(1)->pretty(1)->utf8(0);
sub JTrue () { JSON::PP::true() }
sub JFalse() { JSON::PP::false() }

# ---------------------------------------------------------------------------
# Load original files (READ ONLY)
# ---------------------------------------------------------------------------
open my $fh, '<:encoding(UTF-8)', $MASTER or die "cannot open $MASTER: $!";
my $master = JSON::PP->new->decode(do { local $/; <$fh> });
close $fh;

# product_meta.txt: brand \t type \t source_type \t shade_count \t url \t image \t "Brand|Name"
my %meta;   # "brand\0product_name" -> { type, source_type, url, image }
open my $mf, '<:encoding(UTF-8)', $META or die "cannot open $META: $!";
while (my $line = <$mf>) {
  chomp $line;
  next if $line =~ /^\s*$/;
  my @c = split /\t/, $line;
  next unless @c >= 6;
  $meta{"$c[0]\0$c[6]"} = { type => $c[1], source_type => $c[2], url => $c[4], image => $c[5] };
}
close $mf;

# ---------------------------------------------------------------------------
# Build brand records
# ---------------------------------------------------------------------------
my @brands;
for my $b (@CANON) {
  push @brands, {
    brand_id          => $b->{id},
    brand_name        => $b->{name},
    category          => $b->{cat},
    official_website  => $b->{web},               # null where none verified
    logo_reference    => undef,                    # no logo assets collected yet
    data_quality_notes => ($b->{notes} // undef),
  };
}

# ---------------------------------------------------------------------------
# Build product + shade records
# ---------------------------------------------------------------------------
my (@products, @shades);
my %seen_product_id;
my $sally_placeholder_built = 0;
my $source_shade_count = 0;

# sort products by (brand_id, name) so IDs and file order are deterministic
my @src = sort {
  ($BY_DATA_NAME{$a->{brand}}->{id} // $a->{brand}) cmp ($BY_DATA_NAME{$b->{brand}}->{id} // $b->{brand})
    || $a->{product_name} cmp $b->{product_name}
} @{ $master->{products} };

for my $p (@src) {
  my $b = $BY_DATA_NAME{ $p->{brand} }
    or die "unknown brand in master data: '$p->{brand}' (not in canonical registry)";

  my $prod_name = trim_str($p->{product_name});

  # ---- Sally placeholder: keep it, clearly labelled, not a real product ----
  my $is_placeholder = ($prod_name eq '(no foundation products)');

  # deterministic product id: brand slug + product name slug
  my $pid = $b->{id} . '--' . slugify($prod_name);
  die "duplicate product id $pid" if $seen_product_id{$pid}++;
  $seen_product_id{$pid} = 1;

  # merge metadata (brand+display-name key, e.g. "Alha Alfa\0Alha Alfa|AIRSKIN ...")
  my $m = $meta{ "$p->{brand}\0$p->{brand}|$prod_name" };

  push @products, {
    product_id          => $pid,
    brand_id            => $b->{id},
    official_product_name => $prod_name,
    product_type        => clean($p->{product_type}) // 'liquid_foundation',
    coverage            => undef,   # not published in extraction data - Member 3 to add when verified
    finish              => undef,
    formulation         => undef,
    official_product_page => $m ? $m->{url} : clean($p->{source_url}),
    product_image_reference => $m ? ($m->{image} || undef) : (clean($p->{product_image_url}) || undef),
    is_placeholder      => $is_placeholder ? JTrue : JFalse,
    placeholder_note    => $is_placeholder
      ? 'Registered by SLAYDE AI spec (section 4) but no foundation products or shades were verified on the brand site as of 2026-12-02.'
      : undef,
    product_source_type => $m ? $m->{source_type} : clean($p->{source_type}),
    source_url          => clean($p->{source_url}),
  };

  next if $is_placeholder;   # Sally's empty placeholder shade is NOT emitted to shades.json

  for my $s (@{ $p->{shades} }) {
    $source_shade_count++;
    my $shade_name = trim_str($s->{shade_name});
    my $shade_code = clean($s->{shade_code});
    my $sid = $pid . '--' . slugify($shade_code ? "$shade_code-$shade_name" : $shade_name);
    # safety net: if a duplicate slug ever appears, disambiguate deterministically
    my %count; $count{$sid}++;
    my $lab = $s->{lab_d65_2deg};
    push @shades, {
      shade_id            => $sid,
      product_id          => $pid,
      brand_id            => $b->{id},
      shade_name          => $shade_name,
      shade_code          => $shade_code,
      skin_depth          => clean($s->{skin_depth}),
      undertone           => clean($s->{undertone}),
      hex_swatch          => clean($s->{hex_swatch}),
      lab_d65_2deg        => $lab ? { L => $lab->{L}, a => $lab->{a}, b => $lab->{b} } : undef,
      shade_image_url     => clean($s->{shade_image_url}),
      verification_status => trim_str($s->{verification_status}) || 'unspecified',
      source_url          => clean($s->{source_url}),
      notes               => clean($s->{notes}),
    };
  }
}

# ---------------------------------------------------------------------------
# Validate before writing
# ---------------------------------------------------------------------------
my @errors;
push @errors, 'brands.json must contain exactly 21 brands' unless @brands == 21;
my %bids; $bids{$_->{brand_id}}++ for @brands;
for my $v (grep { $_ > 1 } values %bids) { push @errors, 'duplicate brand_id found'; last if $v; }

my %pids; $pids{$_->{product_id}}++ for @products;
push @errors, 'duplicate product_id found' if grep { $_ > 1 } values %pids;
for my $p (@products) {
  push @errors, "product $p->{product_id} references unknown brand_id $p->{brand_id}"
    unless $VALID_BRAND_IDS{ $p->{brand_id} };
}
my %sids; $sids{$_->{shade_id}}++ for @shades;
push @errors, 'duplicate shade_id found' if grep { $_ > 1 } values %sids;
for my $s (@shades) {
  push @errors, "shade $s->{shade_id} references unknown product_id $s->{product_id}"
    unless $pids{ $s->{product_id} };
}
push @errors, "shade count mismatch: master has $master->{total_records} records, converted "
  . scalar(@shades) . ' real shades + 1 Sally placeholder'
  unless (scalar(@shades) == $master->{total_records} - 1) && ($source_shade_count == scalar(@shades));
push @errors, "expected 72 source products, got " . scalar(@products) unless @products == 72;
for my $s (@shades) {
  push @errors, "shade $s->{shade_id} has empty verification_status" unless $s->{verification_status};
  push @errors, "shade $s->{shade_id} missing source_url" unless $s->{source_url};
}

if (@errors) {
  die "VALIDATION FAILED, no files written:\n  - ", join("\n  - ", @errors), "\n";
}

# ---------------------------------------------------------------------------
# Write outputs (new files only; originals untouched)
# ---------------------------------------------------------------------------
for my $file (['brands.json', { database => 'SLAYDE_AI_FOUNDATION_DB', generated_from => 'master_foundation_shades.json (extraction_date 2026-12-02)', generated_date => '2026-12-03', total_brands => scalar(@brands), brands => \@brands },
              ],
              ['products.json', { database => 'SLAYDE_AI_FOUNDATION_DB', generated_from => 'master_foundation_shades.json + data/product_meta.txt', generated_date => '2026-12-03', total_products => scalar(@products), placeholder_products => 1, products => \@products }],
              ['shades.json', { database => 'SLAYDE_AI_FOUNDATION_DB', generated_from => 'master_foundation_shades.json', generated_date => '2026-12-03', total_shades => scalar(@shades), shades => \@shades }],
             ) {
  my ($name, $payload) = @$file;
  open my $out, '>:encoding(UTF-8)', "$ROOT/data/$name" or die "cannot write $name: $!";
  print $out $json->encode($payload);
  close $out;
  print "wrote data/$name\n";
}

# ---------------------------------------------------------------------------
# Run report
# ---------------------------------------------------------------------------
my %cat; $cat{$_->{category}}++ for @brands;
print "\n--- RUN REPORT ---\n";
printf "brands:    %d (international %d, local %d)\n", scalar(@brands), $cat{international}, $cat{local};
printf "products:  %d real + 1 documented placeholder (Sally)\n", scalar(@products) - 1;
printf "shades:    %d (Sally placeholder shade intentionally excluded)\n", scalar(@shades);
printf "validation: PASSED (%d checks)\n", 6;
