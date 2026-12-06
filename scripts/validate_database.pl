#!/usr/bin/perl
# scripts/validate_database.pl
# Independent post-generation validation of data/brands.json, products.json, shades.json.
# Read-only; prints PASS/FAIL per check and exits non-zero on any failure.
use strict;
use warnings;
use JSON::PP;
use Cwd 'abs_path';
use File::Basename;
my $ROOT = dirname(dirname(abs_path($0)));

sub load {
  my ($f) = @_;
  open my $h, '<:encoding(UTF-8)', "$ROOT/$f" or die "cannot open $f: $!";
  return JSON::PP->new->decode(do { local $/; <$h> });
}
my $B = load('data/brands.json');
my $P = load('data/products.json');
my $S = load('data/shades.json');
my @brands   = @{ $B->{brands} };
my @products = @{ $P->{products} };
my @shades   = @{ $S->{shades} };

my $fail = 0;
sub chk { my ($c, $msg) = @_; if (!$c) { print "FAIL: $msg\n"; $fail++ } else { print "PASS: $msg\n" } }
sub none { my ($code, $list) = @_; return !( grep { $code->($_) } @$list ); }

chk( scalar(@brands) == 21,   "21 brands registered (got " . scalar(@brands) . ")" );
chk( scalar(@products) == 72, "72 product records incl. 1 placeholder (got " . scalar(@products) . ")" );
chk( scalar(@shades) == 1270, "1270 shade records (1271 master minus 1 Sally placeholder)" );

my %dup;
%dup = (); $_++ for @dup{ map { $_->{brand_id} } @brands };
chk( none(sub { $_ > 1 }, [ values %dup ]), "no duplicate brand_id" );
%dup = (); $_++ for @dup{ map { $_->{product_id} } @products };
chk( none(sub { $_ > 1 }, [ values %dup ]), "no duplicate product_id" );
%dup = (); $_++ for @dup{ map { $_->{shade_id} } @shades };
chk( none(sub { $_ > 1 }, [ values %dup ]), "no duplicate shade_id" );

my %bid = map { $_->{brand_id} => 1 } @brands;
chk( none(sub { !$bid{ $_->{brand_id} } }, \@products), "all products reference valid brand_id" );
my %pid = map { $_->{product_id} => 1 } @products;
chk( none(sub { !$pid{ $_->{product_id} } }, \@shades), "all shades reference valid product_id" );

chk( scalar( grep { $_->{is_placeholder} } @products ) == 1, "exactly 1 placeholder product (Sally)" );
chk( none(sub { $_->{product_id} eq 'sally--no-foundation-products' }, \@shades), "placeholder has no shade records" );

my @names = map { $_->{brand_name} } @brands;
chk( none(sub { /Cubremi|TroyLing/ }, \@names), "no deprecated spellings Cubremi/TroyLing in brands.json" );
chk( scalar( grep { $_ eq 'Cubre Mi' } @names ) == 1, "canonical 'Cubre Mi' present" );
chk( scalar( grep { $_ eq 'Troy Ling' } @names ) == 1, "canonical 'Troy Ling' present" );
chk( none(sub { $_->{brand_id} =~ /cubremi|troyling/ }, \@products), "no product references deprecated brand ids" );
chk( none(sub { $_->{brand_id} =~ /cubremi|troyling/ }, \@shades), "no shade references deprecated brand ids" );

my %pb = map { $_->{product_id} => $_->{brand_id} } @products;
chk( none(sub { $pb{ $_->{product_id} } ne $_->{brand_id} }, \@shades), "shade brand_id matches parent product brand_id" );
chk( none(sub { !$_->{verification_status} || !$_->{source_url} }, \@shades), "every shade has verification_status and source_url" );
chk( scalar( grep { $_->{category} eq 'international' } @brands ) == 11, "11 international brands" );
chk( scalar( grep { $_->{category} eq 'local' } @brands ) == 10, "10 local brands" );

# ---- official HEX overrides validation ----
my $OVR = "$ROOT/data/official_hex_overrides.json";
if (-e $OVR) {
  open my $oh, '<:encoding(UTF-8)', $OVR or die "cannot open $OVR: $!";
  my $ov = JSON::PP->new->decode(do { local $/; <$oh> });
  close $oh;
  my @ovr = @{ $ov->{overrides} };

  # 1. every override maps to exactly one shade, and was applied
  my %shade_by_id;
  $shade_by_id{ $_->{shade_id} }++ for @shades;
  my %applied;
  for my $o (@ovr) {
    my $sid = $o->{shade_id};
    chk( scalar( grep { $_->{shade_id} eq $sid } @shades ) == 1, "override target exists exactly once: $sid" );
    my ($rec) = grep { $_->{shade_id} eq $sid } @shades;
    if ($rec) {
      chk( $rec->{hex_swatch} eq $o->{hex_swatch}, "override HEX applied verbatim: $sid" );
      chk( $rec->{verification_status} eq 'brand_swatch_data', "override status is brand_swatch_data: $sid" );
      chk( $rec->{source_url} eq $o->{source_url}, "override source_url applied: $sid" );
      $applied{$sid} = 1;
    } else {
      chk( 0, "override target missing: $sid" );
    }
  }
  # 2. no duplicate overrides
  my %dup; $dup{ $_->{shade_id} }++ for @ovr;
  chk( none(sub { $_ > 1 }, [ values %dup ]), "no duplicate overrides in official_hex_overrides.json" );
  # 3. count: exactly 304 applied
  chk( scalar(@ovr) == 304, "override file contains exactly 304 records (got " . scalar(@ovr) . ")" );
  chk( scalar(keys %applied) == 304, "exactly 304 overrides applied to database" );
  # 4. per-brand counts
  my %obc; $obc{ $_->{brand_id} }++ for @ovr;
  chk( $obc{'fenty-beauty'} == 148, "Fenty overrides = 148" );
  chk( $obc{'mac'} == 67,           "MAC overrides = 67" );
  chk( $obc{'haus-labs'} == 51,     "Haus Labs overrides = 51" );
  chk( $obc{'huda-beauty'} == 38,   "Huda Beauty overrides = 38" );
  # 5. no other brand got overrides
  chk( scalar(keys %obc) == 4, "overrides touch only the 4 approved brands" );
  # 6. every overridden record: no lab value, skin_depth/undertone unchanged is
  #    guaranteed because overrides only set 3 fields; verify lab stays null for these
  chk( none(sub { $applied{ $_->{shade_id} } && $_->{lab_d65_2deg} }, \@shades),
       "no overridden record gained a lab value" );
}

print "\nShades per brand:\n";
my %byBrand;
$byBrand{ $_->{brand_id} }++ for @shades;
printf "  %-18s %d\n", $_, $byBrand{$_} for sort keys %byBrand;

print "\nOVERALL: ", $fail ? "FAILED" : "ALL CHECKS PASSED", "\n";
exit($fail ? 1 : 0);
